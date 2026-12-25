"use client";

import {
  corpiqSafeToRerunAfterPortalCheck,
  formatCorpiqFailure,
  formatJobMessagePreview,
  formatSoquijFailure,
  formatTalFailure,
  localizeCorpiqStageLabel,
  parseCorpiqJobMessage,
  formatSearchAddress,
  formatTalScreeningPreview,
  landlordFromDossier,
  parseIdDocumentExtractMessage,
  parseIncomeDocumentExtractMessage,
  parseSoquijScreeningMessage,
  parseTalScreeningMessage,
  SOQUIJ_SEARCH_URL,
  soquijManualSearchQuery,
  soquijManualSearchTip,
  soquijOffersManualSearch,
  precisionLabel,
  pluralCount,
  sourceLabel,
  talReasonLabel,
  tenantFromDossier,
  HIDDEN_SCREENING_JOB_TYPES,
  jobTypeLabel,
  type SoquijDecision,
  type TalDossier,
  type TalSearch,
} from "@/lib/jobMessageFormat";
import {
  idScreeningGlance,
  incomeScreeningGlance,
  householdAffordabilityGlance,
  soquijScreeningGlance,
  talScreeningGlance,
  type GlanceTone,
  type HouseholdAffordability,
  type ScreeningGlanceRow,
} from "@/lib/screeningGlance";
import type { ApplicationJob, ApplicationMember } from "@/lib/adminApi";
import {
  startCorpiqScreening,
  startSoquijScreening,
} from "@/lib/adminApi";
import {
  fetchMemberDocumentBlob,
  triggerBlobDownload,
} from "@/lib/adminDocuments";
import { resolveCorpiqReportDocument } from "@/lib/corpiqAdmin";
import { resolveTalDossierDocument } from "@/lib/talAdmin";
import {
  corpiqPortalPreflightIssues,
  corpiqPreflightLabel,
} from "@/lib/corpiqPreflight";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import type { Locale } from "@/lib/i18n";
import { useAdminLocaleContext } from "../../AdminLocaleContext";
import { useAdminContestUi } from "../../AdminContestContext";
import { useEffect, useState } from "react";

function jobStatusClass(status: string): string {
  switch (status) {
    case "completed":
      return "admin-status admin-status-accepted";
    case "failed":
      return "admin-status admin-status-rejected";
    case "skipped":
      return "admin-status admin-status-draft";
    case "running":
      return "admin-status admin-status-collecting";
    default:
      return "admin-status admin-status-submitted";
  }
}

function copy(locale: Locale) {
  if (locale === "en") {
    return {
      noJobs: "No jobs for this application.",
      practiceNote:
        "Practice file: screening checks (TAL, SOQUIJ, payslip) are not run on practice applications.",
      applicant: "Applicant",
      viewTalDossier: "View dossier",
      tenantMatches: "Tenant matches",
      landlordMentions: "Landlord mentions",
      otherDossiers: (n: number) =>
        `${pluralCount(n, "other dossier", "other dossiers")} at this address (not this applicant)`,
      noDossiers: "No dossiers found",
      dossiers: (n: number) => pluralCount(n, "dossier", "dossiers"),
      tenants: (n: number) => pluralCount(n, "tenant", "tenants"),
      landlords: (n: number) => pluralCount(n, "landlord", "landlords"),
      roleTenant: "tenant",
      roleLandlord: "landlord",
      detailSkipped: "Detail page not loaded",
      detailError: "Detail page error",
      detailTruncated: "Building search truncated: some dossier details were skipped",
      idCheck: "ID verification",
      idAddressesUsed: "ID addresses used for TAL",
      extractedAddresses: "Extracted addresses",
      notUsedForTal: "not used for TAL",
      nameRead: "Name read",
      name: "Name",
      formMismatch: "≠ form",
      formDiffers: "differs from form",
      incomeTitle: "Pay stub check",
      incomeEmployee: "Employee (stub)",
      incomeEmployer: "Employer (stub)",
      incomeNet: "Net pay",
      incomeGross: "Gross",
      incomeRateHours: "Rate / hours",
      incomePeriod: "Pay period",
      incomePayDate: "Pay date",
      incomeNotPayslip: "Not recognized as a pay stub",
      soquijOpen: "Open ↗",
      soquijManualOpen: "Search on SOQUIJ ↗",
      soquijSearchFailed: "Search failed",
      soquijNoDecisions: "No published written decisions found",
      soquijFound: (n: number) => `${n} published decision(s) found: review recommended`,
      soquijMore: (n: number) => `+${n} more not shown`,
      soquijMock: "Simulation mode",
      soquijQuery: "Query",
      soquijRelated: "Related: verify in decision (name may be inside text)",
      soquijSecondary: "Secondary results",
      soquijOther: "Other SOQUIJ results",
      soquijStrong: "High confidence",
      soquijSurname: "Surname match",
      soquijRerun: "Re-run SOQUIJ",
      soquijRetryLater: "Retry later",
      soquijRerunConfirm: "Re-run SOQUIJ for this applicant?",
      review: "Review",
      glanceCheck: "Check",
      glanceResult: "Result",
    };
  }
  return {
    noJobs: "Aucune tâche pour cette demande.",
    practiceNote:
      "Dossier d'exercice : les vérifications (TAL, SOQUIJ, talon de paie) ne sont pas lancées pour les dossiers d'exercice.",
    applicant: "Demandeur",
    viewTalDossier: "Voir le dossier",
    tenantMatches: "Correspondances locataire",
    landlordMentions: "Mentions locateur",
    otherDossiers: (n: number) =>
      `${pluralCount(n, "autre dossier", "autres dossiers")} à cette adresse (pas ce demandeur)`,
    noDossiers: "Aucun dossier trouvé",
    dossiers: (n: number) => pluralCount(n, "dossier", "dossiers"),
    tenants: (n: number) => pluralCount(n, "locataire", "locataires"),
    landlords: (n: number) => pluralCount(n, "locateur", "locateurs"),
    roleTenant: "locataire",
    roleLandlord: "locateur",
    detailSkipped: "Page détail non chargée",
    detailError: "Erreur page détail",
    detailTruncated:
      "Recherche immeuble tronquée: certains détails de dossiers ont été omis",
    idCheck: "Vérification pièce d'identité",
    idAddressesUsed: "Adresses ID utilisées pour TAL",
    extractedAddresses: "Adresses extraites",
    notUsedForTal: "non utilisée pour TAL",
    nameRead: "Nom lu",
    name: "Nom",
    formMismatch: "≠ formulaire",
    formDiffers: "différent du formulaire",
    incomeTitle: "Vérification talon de paie",
    incomeEmployee: "Employé (talon)",
    incomeEmployer: "Employeur (talon)",
    incomeNet: "Paie nette",
    incomeGross: "Brut",
    incomeRateHours: "Taux / heures",
    incomePeriod: "Période",
    incomePayDate: "Date de paie",
    incomeNotPayslip: "Non reconnu comme talon de paie",
    soquijOpen: "Ouvrir ↗",
    soquijManualOpen: "Chercher sur SOQUIJ ↗",
    soquijSearchFailed: "Échec de la recherche",
    soquijNoDecisions: "Aucune décision écrite publiée trouvée",
    soquijFound: (n: number) => `${n} décision(s) publiée(s) trouvée(s): révision recommandée`,
    soquijMore: (n: number) => `+${n} autre(s) non affichée(s)`,
    soquijMock: "Mode simulation",
    soquijQuery: "Recherche",
    soquijRelated: "Connexe: vérifier dans la décision (nom possiblement dans le texte)",
    soquijSecondary: "Résultats secondaires",
    soquijOther: "Autres résultats SOQUIJ",
      soquijStrong: "Haute confiance",
      soquijSurname: "Nom de famille",
      soquijRerun: "Relancer SOQUIJ",
      soquijRetryLater: "Réessayer plus tard",
      soquijRerunConfirm: "Relancer SOQUIJ pour ce demandeur ?",
      review: "Voir",
      glanceCheck: "Contrôle",
      glanceResult: "Résultat",
    };
}

function glanceMark(tone: GlanceTone): { symbol: string; className: string; label: string } {
  switch (tone) {
    case "ok":
      return { symbol: "✓", className: "text-emerald-700", label: "ok" };
    case "warn":
      return { symbol: "!", className: "font-bold text-amber-700", label: "warn" };
    case "bad":
      return { symbol: "✗", className: "text-red-700", label: "bad" };
    case "pending":
      return { symbol: "…", className: "text-[var(--ml-steel)]", label: "pending" };
    default:
      return { symbol: "–", className: "text-[var(--ml-steel)]", label: "neutral" };
  }
}

function GlanceTable({
  rows,
  locale,
}: {
  rows: Array<ScreeningGlanceRow & { onReview?: () => void }>;
  locale: Locale;
}) {
  const c = copy(locale);
  if (rows.length === 0) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--ml-line)] text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ml-steel)]">
            <th className="w-8 py-2 pr-2" />
            <th className="py-2 pr-3">{c.glanceCheck}</th>
            <th className="py-2 pr-3">{c.glanceResult}</th>
            <th className="w-16 py-2 text-right" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const mark = glanceMark(row.tone);
            return (
              <tr key={row.key} className="border-b border-[var(--ml-line)] last:border-b-0 align-top">
                <td className={`py-2.5 pr-2 text-base leading-none ${mark.className}`} aria-label={mark.label}>
                  {mark.symbol}
                </td>
                <td className="py-2.5 pr-3 font-medium text-[var(--ml-ink)]">{row.checkLabel}</td>
                <td className="py-2.5 pr-3 text-[var(--ml-ink)]">
                  <p>{row.summary}</p>
                  {row.issues.length > 0 ? (
                    <ul className="mt-1 space-y-0.5 text-xs text-[var(--ml-steel)]">
                      {row.issues.map((issue) => (
                        <li key={issue}>• {issue}</li>
                      ))}
                    </ul>
                  ) : null}
                </td>
                <td className="py-2.5 text-right">
                  {row.onReview ? (
                    <button
                      type="button"
                      onClick={row.onReview}
                      className="text-xs font-medium text-[var(--ml-accent)] underline-offset-2 hover:underline"
                    >
                      {c.review}
                    </button>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function memberFormName(member?: ApplicationMember): string {
  if (!member) return "";
  const legal = [member.given_name, member.family_name].filter(Boolean).join(" ");
  return legal || member.invited_name || "";
}

function DocumentsGlanceTable({
  idJob,
  incomeJob,
  talJob,
  soquijJob,
  locale,
  formName,
  onReviewDocuments,
}: {
  idJob?: ApplicationJob;
  incomeJob?: ApplicationJob;
  talJob?: ApplicationJob;
  soquijJob?: ApplicationJob;
  locale: Locale;
  formName?: string | null;
  onReviewDocuments?: (kind: "id" | "income") => void;
}) {
  const rows: Array<ScreeningGlanceRow & { onReview?: () => void }> = [];
  if (idJob) {
    rows.push({
      ...idScreeningGlance(
        parseIdDocumentExtractMessage(idJob.message),
        idJob.status,
        locale,
        formName
      ),
      onReview: onReviewDocuments ? () => onReviewDocuments("id") : undefined,
    });
  }
  if (incomeJob) {
    rows.push({
      ...incomeScreeningGlance(
        parseIncomeDocumentExtractMessage(incomeJob.message),
        incomeJob.status,
        locale
      ),
      onReview: onReviewDocuments ? () => onReviewDocuments("income") : undefined,
    });
  }
  if (talJob) {
    rows.push({
      ...talScreeningGlance(
        parseTalScreeningMessage(talJob.message),
        talJob.status,
        locale
      ),
    });
  }
  if (soquijJob) {
    rows.push({
      ...soquijScreeningGlance(
        parseSoquijScreeningMessage(soquijJob.message),
        soquijJob.status,
        locale,
        soquijJob.status === "running"
          ? soquijJob.updated_at
          : soquijJob.created_at
      ),
    });
  }
  return <GlanceTable rows={rows} locale={locale} />;
}

function DossierRow({
  dossier,
  kind,
  locale,
  memberDocs,
  applicationId,
}: {
  dossier: TalDossier;
  kind: "tenant" | "landlord" | "other";
  locale: Locale;
  memberDocs?: { id: number; document_type?: string | null }[] | null;
  applicationId?: number;
}) {
  const c = copy(locale);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const mark = kind === "tenant" ? "✓" : kind === "landlord" ? "◈" : "·";
  const emphasis =
    kind === "tenant"
      ? "font-medium text-[var(--ml-pine)]"
      : kind === "landlord"
        ? "font-medium text-[var(--ml-ink)]"
        : "text-[var(--ml-steel)]";
  const label =
    kind === "tenant"
      ? tenantFromDossier(dossier)
      : kind === "landlord"
        ? landlordFromDossier(dossier)
        : tenantFromDossier(dossier);
  const roleHint =
    kind === "tenant" ? c.roleTenant : kind === "landlord" ? c.roleLandlord : null;
  const docRef = resolveTalDossierDocument(dossier, memberDocs);

  const openDossier = async () => {
    if (!docRef || applicationId == null) return;
    setBusy(true);
    setErr(null);
    try {
      const blob = await fetchMemberDocumentBlob(
        applicationId,
        docRef.id,
        "inline",
        docRef.contentType
      );
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      setErr(
        locale === "fr"
          ? "Impossible d'ouvrir le dossier TAL."
          : "Could not open TAL dossier."
      );
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--ml-line)] bg-[var(--ml-card)] px-3 py-2 text-sm">
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className={emphasis}>
          {mark} {dossier.dossier || "—"}
        </span>
        {roleHint ? (
          <span className="admin-field-label !normal-case !tracking-normal">{roleHint}</span>
        ) : null}
        {label ? <span className="truncate text-[var(--ml-ink)]">{label}</span> : null}
        {dossier.case_status ? (
          <span className="text-xs text-[var(--ml-steel)]">{dossier.case_status}</span>
        ) : null}
        {dossier.detail_skipped ? (
          <span className="text-xs text-[var(--ml-steel)]">{c.detailSkipped}</span>
        ) : null}
        {dossier.detail_error ? (
          <span className={`${adminUi.alertWarn} !inline !border-0 !bg-transparent !p-0 text-xs`}>
            {c.detailError}: {dossier.detail_error}
          </span>
        ) : null}
        {err ? <span className="text-xs text-red-700">{err}</span> : null}
      </div>
      {docRef ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void openDossier()}
          className={`${adminUi.talLink} disabled:opacity-50`}
        >
          {c.viewTalDossier}
        </button>
      ) : null}
    </li>
  );
}

function SearchBlock({
  search,
  locale,
  memberDocs,
  applicationId,
}: {
  search: TalSearch;
  locale: Locale;
  memberDocs?: { id: number; document_type?: string | null }[] | null;
  applicationId?: number;
}) {
  const c = copy(locale);
  const dossiers = search.dossiers || [];
  const tenants = dossiers.filter((d) => d.name_match === true);
  const landlords = dossiers.filter(
    (d) => d.landlord_match === true && d.name_match !== true
  );
  const others = dossiers.filter(
    (d) => d.name_match !== true && d.landlord_match !== true
  );
  const dossierCount = search.dossier_count ?? dossiers.length;
  const addressLine =
    formatSearchAddress(search.input, locale) ||
    (typeof search.raw_address === "string" && search.raw_address.trim()
      ? search.raw_address.trim()
      : null);

  return (
    <div className="rounded-lg border border-[var(--ml-line)] bg-[var(--ml-paper)] p-3">
      <div className="text-sm font-semibold text-[var(--ml-ink)]">
        {sourceLabel(search.source, locale)}
        {search.search_precision === "unit" || search.search_precision === "building" ? (
          <span className="font-normal text-[var(--ml-steel)]">
            {" "}
            ({precisionLabel(search.search_precision, locale)})
          </span>
        ) : null}
      </div>
      {addressLine ? (
        <p className="mt-0.5 text-sm text-[var(--ml-ink)]">{addressLine}</p>
      ) : null}
      {search.status !== "completed" ? (
        <p className={`${adminUi.alertWarn} mt-2 !border-0 !bg-transparent !p-0`}>
          {talReasonLabel(search.reason || search.status, search.source, locale)}
        </p>
      ) : (
        <>
          <p className="mt-2 text-xs text-[var(--ml-steel)]">
            {c.dossiers(dossierCount)}
            {typeof search.name_match_count === "number"
              ? ` · ${c.tenants(search.name_match_count)}`
              : null}
            {typeof search.landlord_mention_count === "number" &&
            search.landlord_mention_count > 0
              ? ` · ${c.landlords(search.landlord_mention_count)}`
              : null}
            {typeof search.elapsed_seconds === "number"
              ? ` · ~${Math.round(search.elapsed_seconds)}s`
              : null}
          </p>
          {search.building_detail_truncated ? (
            <p className={`${adminUi.alertWarn} mt-2 !border-0 !bg-transparent !p-0 text-xs`}>
              {c.detailTruncated}
            </p>
          ) : null}
          {dossierCount === 0 && tenants.length === 0 && landlords.length === 0 ? (
            <p className={`${adminUi.empty} mt-2`}>{c.noDossiers}</p>
          ) : null}
          {tenants.length > 0 ? (
            <div className="mt-3">
              <p className="admin-field-label">{c.tenantMatches}</p>
              <ul className="mt-1.5 space-y-2">
                {tenants.map((d) => (
                  <DossierRow
                    key={`t-${d.dossier}`}
                    dossier={d}
                    kind="tenant"
                    locale={locale}
                    memberDocs={memberDocs}
                    applicationId={applicationId}
                  />
                ))}
              </ul>
            </div>
          ) : null}
          {landlords.length > 0 ? (
            <div className="mt-3">
              <p className="admin-field-label">{c.landlordMentions}</p>
              <ul className="mt-1.5 space-y-2">
                {landlords.map((d) => (
                  <DossierRow
                    key={`l-${d.dossier}`}
                    dossier={d}
                    kind="landlord"
                    locale={locale}
                    memberDocs={memberDocs}
                    applicationId={applicationId}
                  />
                ))}
              </ul>
            </div>
          ) : null}
          {others.length > 0 ? (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs text-[var(--ml-steel)]">
                {c.otherDossiers(others.length)}
              </summary>
              <ul className="mt-1 space-y-1">
                {others.map((d) => (
                  <DossierRow
                    key={`o-${d.dossier}`}
                    dossier={d}
                    kind="other"
                    locale={locale}
                    memberDocs={memberDocs}
                    applicationId={applicationId}
                  />
                ))}
              </ul>
            </details>
          ) : null}
        </>
      )}
    </div>
  );
}

const SOQUIJ_HOST = "citoyens.soquij.qc.ca";

function isSoquijUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === SOQUIJ_HOST;
  } catch {
    return false;
  }
}

function isTalTribunal(tribunal: string | undefined): boolean {
  if (!tribunal) return false;
  const t = tribunal.toUpperCase();
  return t.includes("T.A.L") || t.includes("TAL") || t.includes("R.D.L") || t.includes("RDL");
}

function SoquijDecisionList({
  decisions,
  locale,
}: {
  decisions: SoquijDecision[];
  locale: Locale;
}) {
  if (decisions.length === 0) return null;
  return (
    <ul className="space-y-2">
      {decisions.map((d, i) => (
        <SoquijDecisionRow key={d.url ?? i} decision={d} locale={locale} />
      ))}
    </ul>
  );
}

function SoquijCollapsedGroup({
  title,
  decisions,
  locale,
  limit = 30,
}: {
  title: string;
  decisions: SoquijDecision[];
  locale: Locale;
  limit?: number;
}) {
  const c = copy(locale);
  if (decisions.length === 0) return null;
  return (
    <details className="mt-1">
      <summary className="cursor-pointer text-xs text-[var(--ml-steel)]">
        {title} ({decisions.length})
      </summary>
      <div className="mt-2">
        <SoquijDecisionList decisions={decisions.slice(0, limit)} locale={locale} />
        {decisions.length > limit ? (
          <p className="mt-1 text-xs text-[var(--ml-steel)]">{c.soquijMore(decisions.length - limit)}</p>
        ) : null}
      </div>
    </details>
  );
}

function SoquijDecisionRow({
  decision,
  locale,
}: {
  decision: SoquijDecision;
  locale: Locale;
}) {
  const c = copy(locale);
  const safeUrl = isSoquijUrl(decision.url) ? decision.url : undefined;
  const isRespondent = decision.applicant_role === "respondent";
  const isPlaintiff = decision.applicant_role === "plaintiff";
  const isRelated = decision.match_level === "related";
  const isStrong = decision.match_level === "strong";
  const isSurname = decision.match_level === "surname";

  return (
    <li
      className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm ${
        isRespondent
          ? "border-red-200 bg-red-50"
          : isRelated
            ? "border-amber-200 bg-amber-50"
            : "border-[var(--ml-line)] bg-[var(--ml-card)]"
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-[var(--ml-ink)]">
            {decision.parties || decision.title || "—"}
          </p>
          {isStrong ? (
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-medium text-emerald-800">
              {c.soquijStrong}
            </span>
          ) : isSurname ? (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700">
              {c.soquijSurname}
            </span>
          ) : isRelated ? (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800">
              {locale === "fr" ? "connexe" : "related"}
            </span>
          ) : null}
          {isRespondent ? (
            <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-semibold text-red-700">
              {locale === "fr" ? "défendeur" : "respondent"}
            </span>
          ) : isPlaintiff ? (
            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs font-medium text-blue-600">
              {locale === "fr" ? "demandeur" : "plaintiff"}
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 text-xs text-[var(--ml-steel)]">
          {[decision.date, decision.tribunal].filter(Boolean).join(" · ")}
        </p>
      </div>
      {safeUrl ? (
        <a href={safeUrl} target="_blank" rel="noreferrer" className={adminUi.talLink}>
          {c.soquijOpen}
        </a>
      ) : null}
    </li>
  );
}

function SoquijJobCard({ job, locale }: { job: ApplicationJob; locale: Locale }) {
  const c = copy(locale);
  const payload = parseSoquijScreeningMessage(job.message);
  if (!payload) {
    return (
      <p className={adminUi.empty}>
        {formatJobMessagePreview(job.job_type, job.message, locale)}
      </p>
    );
  }

  const isFailed =
    job.status === "failed" || payload.status === "failed";
  const isSkipped =
    job.status === "skipped" || payload.status === "skipped";
  if (isFailed || isSkipped) {
    const failure = formatSoquijFailure(payload, locale);
    const manualQuery = soquijManualSearchQuery(payload);
    const showManual =
      payload.error_code !== "no_family_name" &&
      (soquijOffersManualSearch(payload) || isFailed || isSkipped);
    const boxClass = isFailed
      ? `${adminUi.alertWarn} space-y-1`
      : "space-y-1 rounded-lg border border-[var(--ml-line)] bg-[var(--ml-card)] px-3 py-2";
    return (
      <div className={boxClass}>
        <p className="font-medium text-[var(--ml-ink)]">
          {failure?.title ||
            (isSkipped
              ? locale === "fr"
                ? "Ignoré"
                : "Skipped"
              : c.soquijSearchFailed)}
        </p>
        {failure?.detail ? (
          <p className="text-sm text-[var(--ml-steel)]">{failure.detail}</p>
        ) : null}
        {manualQuery ? (
          <p className="text-xs text-[var(--ml-steel)]">
            {c.soquijQuery}: <span className="font-medium text-[var(--ml-ink)]">{manualQuery}</span>
          </p>
        ) : payload.query ? (
          <p className="text-xs text-[var(--ml-steel)]">
            {c.soquijQuery}: {payload.query}
          </p>
        ) : null}
        {showManual ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
            <a
              href={SOQUIJ_SEARCH_URL}
              target="_blank"
              rel="noreferrer"
              className={adminUi.talLink}
            >
              {c.soquijManualOpen}
            </a>
            <span className="text-xs text-[var(--ml-steel)]">
              {soquijManualSearchTip(locale)}
            </span>
          </div>
        ) : null}
      </div>
    );
  }

  const scoredDecisions = payload.decisions ?? [];
  const hasMatchData =
    scoredDecisions.length > 0 &&
    scoredDecisions.every(
      (d) => d.match_level !== undefined || d.name_match !== undefined
    );
  const allDecisions = hasMatchData
    ? scoredDecisions.filter((d) => d.match_level === "strong")
    : scoredDecisions;
  const totalCount = allDecisions.length;
  const strongMatches = hasMatchData
    ? allDecisions.filter((d) => d.match_level === "strong")
    : [];
  const isTalRespondent = (d: (typeof allDecisions)[number]) =>
    d.match_level === "strong" &&
    d.applicant_role === "respondent" &&
    isTalTribunal(d.tribunal);
  const talRespondents = hasMatchData ? allDecisions.filter(isTalRespondent) : [];
  const secondaryResults = hasMatchData
    ? allDecisions.filter(
        (d) =>
          (d.match_level === "related") &&
          !isTalRespondent(d)
      )
    : [];
  const otherResults = hasMatchData
    ? allDecisions.filter(
        (d) =>
          d.match_level !== "strong" &&
          d.match_level !== "surname" &&
          d.match_level !== "related"
      )
    : [];
  const directCount = hasMatchData ? strongMatches.length : null;

  const otherRespondents = strongMatches.filter(
    (d) => d.applicant_role === "respondent" && !isTalTribunal(d.tribunal)
  );
  const plaintiffs = strongMatches.filter((d) => d.applicant_role === "plaintiff");
  const otherDirect = strongMatches.filter(
    (d) => d.applicant_role !== "respondent" && d.applicant_role !== "plaintiff"
  );
  const shownLegacy = allDecisions.slice(0, 25);

  return (
    <div className="space-y-3 text-sm">
      {payload.queries?.length ? (
        <p className="text-[var(--ml-ink)]">
          {c.soquijQuery}:{" "}
          <span className="font-medium">{payload.queries.join(" · ")}</span>
        </p>
      ) : payload.query ? (
        <p className="text-[var(--ml-ink)]">
          {c.soquijQuery}: <span className="font-medium">{payload.query}</span>
        </p>
      ) : null}

      {talRespondents.length > 0 ? (
        <p className="font-semibold text-red-700">
          {locale === "fr"
            ? `⚠ ${talRespondents.length} décision(s) TAL comme défendeur: révision requise`
            : `⚠ ${talRespondents.length} TAL decision(s) as respondent: review required`}
        </p>
      ) : otherRespondents.length > 0 ? (
        <p className="font-semibold text-red-700">
          {locale === "fr"
            ? `⚠ ${otherRespondents.length} décision(s) comme défendeur: révision requise`
            : `⚠ ${otherRespondents.length} decision(s) as respondent: review required`}
        </p>
      ) : null}

      {totalCount === 0 ? (
        <p className="text-[var(--ml-steel)]">{c.soquijNoDecisions}</p>
      ) : (
        <>
          {/* Direct name matches: shown prominently */}
          {hasMatchData ? (
            <>
              {talRespondents.length > 0 ? (
                <SoquijDecisionList decisions={talRespondents} locale={locale} />
              ) : null}
              {directCount === 0 && talRespondents.length === 0 ? (
              <p className="text-[var(--ml-steel)]">
                {locale === "fr"
                  ? "0 correspondance forte"
                  : "0 strong matches"}
              </p>
            ) : directCount && directCount > 0 ? (
              <>
                {talRespondents.length === 0 && otherRespondents.length === 0 ? (
                  <p className="font-medium text-amber-700">
                    {c.soquijFound(directCount)}
                  </p>
                ) : null}
                <SoquijCollapsedGroup
                  title={
                    locale === "fr"
                      ? "Autres décisions comme défendeur (hors TAL)"
                      : "Other respondent decisions (non-TAL)"
                  }
                  decisions={otherRespondents}
                  locale={locale}
                />
                <SoquijCollapsedGroup
                  title={locale === "fr" ? "Décisions comme demandeur" : "Plaintiff decisions"}
                  decisions={plaintiffs}
                  locale={locale}
                />
                <SoquijCollapsedGroup
                  title={
                    locale === "fr"
                      ? "Autres correspondances directes (rôle inconnu)"
                      : "Other direct matches (role unknown)"
                  }
                  decisions={otherDirect}
                  locale={locale}
                />
              </>
            ) : null}
            </>
          ) : (
            /* Legacy record — no name_match data, show all */
            <>
              <p className="font-medium text-amber-700">{c.soquijFound(totalCount)}</p>
              <SoquijDecisionList decisions={shownLegacy} locale={locale} />
              {allDecisions.length > 25 ? (
                <p className="text-xs text-[var(--ml-steel)]">
                  {c.soquijMore(allDecisions.length - 25)}
                </p>
              ) : null}
            </>
          )}

          {hasMatchData && secondaryResults.length > 0 ? (
            <SoquijCollapsedGroup
              title={c.soquijSecondary}
              decisions={secondaryResults}
              locale={locale}
              limit={40}
            />
          ) : null}

          {/* Broader SOQUIJ results — collapsed, labelled as unverified */}
          {hasMatchData && otherResults.length > 0 ? (
            <details className="mt-1">
              <summary className="cursor-pointer text-xs text-[var(--ml-steel)]">
                {c.soquijOther} ({otherResults.length})
              </summary>
              <ul className="mt-2 space-y-2">
                {otherResults.slice(0, 30).map((d, i) => (
                  <SoquijDecisionRow key={d.url ?? i} decision={d} locale={locale} />
                ))}
                {otherResults.length > 30 ? (
                  <li className="text-xs text-[var(--ml-steel)]">
                    {c.soquijMore(otherResults.length - 30)}
                  </li>
                ) : null}
              </ul>
            </details>
          ) : null}
        </>
      )}

      {payload.note ? (
        <p className="text-xs italic text-[var(--ml-steel)]">{payload.note}</p>
      ) : null}
      {payload.mock ? (
        <p className="text-xs text-amber-600">{c.soquijMock}</p>
      ) : null}
    </div>
  );
}

function TalJobCard({
  job,
  locale,
  memberDocs,
  applicationId,
}: {
  job: ApplicationJob;
  locale: Locale;
  memberDocs?: { id: number; document_type?: string | null }[] | null;
  applicationId?: number;
}) {
  const tal = parseTalScreeningMessage(job.message);
  if (!tal) {
    return (
      <p className={adminUi.empty}>
        {formatJobMessagePreview(job.job_type, job.message, locale)}
      </p>
    );
  }
  const isFailed = job.status === "failed";
  const isSkipped = job.status === "skipped";
  const failure =
    isFailed || isSkipped ? formatTalFailure(tal, locale) : null;
  const searches = tal.searches || [];
  return (
    <div className="space-y-3">
      {failure ? (
        <div
          className={
            isFailed
              ? `${adminUi.alertWarn} space-y-1`
              : "space-y-1 rounded-lg border border-[var(--ml-line)] bg-[var(--ml-card)] px-3 py-2"
          }
        >
          <p className="font-medium text-[var(--ml-ink)]">{failure.title}</p>
          {failure.detail ? (
            <p className="text-sm text-[var(--ml-steel)]">{failure.detail}</p>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-[var(--ml-steel)]">
          {formatTalScreeningPreview(tal, locale)}
        </p>
      )}
      {searches.length > 0 ? (
        <div className="space-y-2">
          {searches.map((search, idx) => (
            <SearchBlock
              key={`${search.source}-${idx}`}
              search={search}
              locale={locale}
              memberDocs={memberDocs}
              applicationId={applicationId}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function JobRow({
  job,
  locale,
  memberDocs,
  applicationId,
}: {
  job: ApplicationJob;
  locale: Locale;
  memberDocs?: { id: number; document_type?: string | null }[] | null;
  applicationId?: number;
}) {
  const isTal = job.job_type === "tal_screening";
  const isSoquij = job.job_type === "soquij_screening";
  return (
    <div className="border-b border-[var(--ml-line)] py-4 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-[var(--ml-ink)]">
          {jobTypeLabel(job.job_type, locale)}
        </span>
        <span className={jobStatusClass(job.status)}>{job.status}</span>
      </div>
      {isTal ? (
        <div className="mt-3">
          <TalJobCard
            job={job}
            locale={locale}
            memberDocs={memberDocs}
            applicationId={applicationId}
          />
        </div>
      ) : isSoquij ? (
        <div className="mt-3">
          <SoquijJobCard job={job} locale={locale} />
        </div>
      ) : (
        <p className={`${adminUi.empty} mt-2`}>
          {formatJobMessagePreview(job.job_type, job.message, locale)}
        </p>
      )}
    </div>
  );
}

function CorpiqMemberControls({
  applicationId,
  memberId,
  member,
  job,
  locale,
  onStarted,
}: {
  applicationId: number;
  memberId: number;
  member: ApplicationMember | undefined;
  job: ApplicationJob | undefined;
  locale: Locale;
  onStarted?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = job?.status === "pending" || job?.status === "running";
  const completed = job?.status === "completed";
  const failed = job?.status === "failed";
  const needsForce = completed || failed;
  const corpiq = parseCorpiqJobMessage(job?.message ?? null);
  const failureCopy = formatCorpiqFailure(corpiq, locale);
  const liveStage = localizeCorpiqStageLabel(corpiq, locale);
  const safeRerunHint = corpiqSafeToRerunAfterPortalCheck(corpiq);
  const resultLine = formatJobMessagePreview(
    "corpiq_screening",
    job?.message ?? null,
    locale
  );
  const preflightIssues = corpiqPortalPreflightIssues(member);
  const portalReady = preflightIssues.length === 0;
  const reportRef = resolveCorpiqReportDocument(
    job?.message ?? null,
    member?.documents
  );
  const reportDocumentId = reportRef?.id ?? null;

  const run = async (force: boolean) => {
    if (force && !window.confirm(
      locale === "fr"
        ? "Relancer la vérification ProprioEnquête pour ce candidat ?"
        : "Re-run ProprioEnquête for this applicant?"
    )) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await startCorpiqScreening(applicationId, memberId, { force });
      onStarted?.();
    } catch (e) {
      setError(formatAdminFetchError(e, locale));
    } finally {
      setBusy(false);
    }
  };

  const openReport = async () => {
    if (reportRef == null) return;
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    setReportBusy(true);
    setError(null);
    const contentType = reportRef.contentType;
    try {
      const blob = await fetchMemberDocumentBlob(
        applicationId,
        reportRef.id,
        "inline",
        contentType
      );
      const url = URL.createObjectURL(blob);
      if (tab && !tab.closed) {
        tab.location.href = url;
      } else {
        triggerBlobDownload(
          blob,
          contentType.includes("pdf") ? "corpiq_report.pdf" : "corpiq_report.html"
        );
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 120_000);
    } catch (e) {
      tab?.close();
      setError(
        formatAdminFetchError(
          e,
          locale,
          locale === "fr"
            ? "Impossible de télécharger le rapport. Réessayez."
            : "Could not download the report. Try again."
        )
      );
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <div className="border-b border-[var(--ml-line)] py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-[var(--ml-ink)]">
              {locale === "fr" ? "ProprioEnquête (crédit)" : "ProprioEnquête (credit)"}
            </p>
            {completed ? (
              <span className="admin-status admin-status-accepted">
                {locale === "fr" ? "Terminé" : "Complete"}
              </span>
            ) : null}
            {failed && !inFlight ? (
              <span className="admin-status admin-status-rejected">
                {locale === "fr" ? "Échec" : "Failed"}
              </span>
            ) : null}
          </div>
          {!completed && !failed && !inFlight ? (
            <p className={`${adminUi.empty} mt-1`}>
              {locale === "fr"
                ? "Dry-run si LIVE_SUBMIT est désactivé sur le serveur."
                : "Dry-run when LIVE_SUBMIT is off on the server."}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {!needsForce && !inFlight ? (
            <button
              type="button"
              disabled={busy || !portalReady}
              title={
                !portalReady
                  ? locale === "fr"
                    ? "Complétez les champs requis ci-dessous"
                    : "Complete the required items below"
                  : undefined
              }
              className={`${adminUi.btnPrimary} disabled:opacity-50`}
              onClick={() => void run(false)}
            >
              {locale === "fr" ? "Lancer la vérification" : "Run credit check"}
            </button>
          ) : null}
          {inFlight ? (
            <span className="admin-status admin-status-collecting">
              {job?.status === "pending"
                ? locale === "fr"
                  ? "En file…"
                  : "Queued…"
                : liveStage
                  ? liveStage
                  : locale === "fr"
                    ? "En cours…"
                    : "Running…"}
            </span>
          ) : null}
          {reportDocumentId != null ? (
            <button
              type="button"
              disabled={reportBusy}
              className={`${adminUi.btnPrimary} disabled:opacity-50`}
              onClick={() => void openReport()}
            >
              {reportBusy
                ? locale === "fr"
                  ? "Ouverture…"
                  : "Opening…"
                : locale === "fr"
                  ? "Voir le rapport"
                  : "View report"}
            </button>
          ) : null}
          {needsForce ? (
            <button
              type="button"
              disabled={busy || !portalReady}
              title={
                !portalReady
                  ? locale === "fr"
                    ? "Complétez les champs requis ci-dessous"
                    : "Complete the required items below"
                  : undefined
              }
              className={`${adminUi.btnSecondary} disabled:opacity-50`}
              onClick={() => void run(true)}
            >
              {locale === "fr" ? "Relancer" : "Re-run"}
            </button>
          ) : null}
        </div>
      </div>
      {completed && !inFlight ? (
        <div className="mt-2 rounded border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-950">
          <p className="font-medium">
            {corpiq?.stage_label ||
              (locale === "fr" ? "Vérification terminée" : "Credit check finished")}
          </p>
          {resultLine ? (
            <p className="mt-0.5 text-xs text-green-900">{resultLine}</p>
          ) : null}
          {corpiq?.summary && corpiq.summary !== corpiq.stage_label ? (
            <p className="mt-1 text-xs text-green-900">{corpiq.summary}</p>
          ) : null}
        </div>
      ) : null}
      {failed && !inFlight ? (
        <div className="mt-2 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-950">
          <p className="font-medium">
            {failureCopy?.title ||
              (locale === "fr" ? "La vérification a échoué" : "Credit check failed")}
          </p>
          {failureCopy?.detail ? (
            <p className="mt-0.5 text-xs">{failureCopy.detail}</p>
          ) : null}
          {!failureCopy && job?.message ? (
            <p className="mt-0.5 text-xs">{resultLine}</p>
          ) : null}
          {safeRerunHint ? (
            <p className="mt-1 text-xs font-medium text-red-900">
              {locale === "fr"
                ? "Après vérification du portail CORPIQ, Relancer est possible."
                : "After checking the CORPIQ portal, Re-run is OK."}
            </p>
          ) : null}
        </div>
      ) : null}
      {!portalReady ? (
        <div className="mt-2 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          <p className="font-medium">
            {locale === "fr"
              ? "Avant ProprioEnquête (sans paiement)"
              : "Before ProprioEnquête (no payment yet)"}
          </p>
          <ul className="mt-1 list-inside list-disc space-y-0.5">
            {preflightIssues.map((code) => (
              <li key={code}>{corpiqPreflightLabel(code, locale)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {error ? (
        <p className={`${adminUi.alertError} mt-2`}>{error}</p>
      ) : null}
    </div>
  );
}

function SoquijMemberControls({
  applicationId,
  memberId,
  job,
  locale,
  onStarted,
}: {
  applicationId: number;
  memberId: number;
  job: ApplicationJob | undefined;
  locale: Locale;
  onStarted?: () => void;
}) {
  const c = copy(locale);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = job?.status === "pending" || job?.status === "running";
  const failed = job?.status === "failed";
  const payload = parseSoquijScreeningMessage(job?.message ?? null);
  const policyBlocked = payload?.error_code === "usage_policy_block";
  const cooldownUntil = payload?.cooldown_until
    ? payload.cooldown_until * 1000
    : job?.updated_at
      ? Date.parse(job.updated_at) + 2 * 60 * 60 * 1000
      : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!policyBlocked || cooldownUntil == null || cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [policyBlocked, cooldownUntil]);
  const cooldownActive =
    policyBlocked && (cooldownUntil == null || now < cooldownUntil);
  const failureCopy = formatSoquijFailure(payload, locale);

  const run = async () => {
    if (cooldownActive || !failed) return;
    if (!window.confirm(c.soquijRerunConfirm)) return;
    setBusy(true);
    setError(null);
    try {
      await startSoquijScreening(applicationId, memberId, { force: true });
      onStarted?.();
    } catch (e) {
      setError(formatAdminFetchError(e, locale));
    } finally {
      setBusy(false);
    }
  };

  if (!job) return null;

  return (
    <div className="border-b border-[var(--ml-line)] py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-[var(--ml-ink)]">SOQUIJ</p>
        <div className="flex flex-wrap items-center gap-2">
          {inFlight ? (
            <span className="admin-status admin-status-collecting">
              {job.status === "pending"
                ? locale === "fr"
                  ? "En file…"
                  : "Queued…"
                : locale === "fr"
                  ? "En cours…"
                  : "Running…"}
            </span>
          ) : failed ? (
            <button
              type="button"
              disabled={busy || cooldownActive}
              title={
                cooldownActive
                  ? locale === "fr"
                    ? "SOQUIJ a bloqué cette recherche. Attendez quelques heures avant de réessayer."
                    : "SOQUIJ blocked this search. Wait a few hours before retrying."
                  : undefined
              }
              className={`${adminUi.btnSecondary} disabled:opacity-50`}
              onClick={() => void run()}
            >
              {cooldownActive ? c.soquijRetryLater : c.soquijRerun}
            </button>
          ) : null}
        </div>
      </div>
      {failed && failureCopy ? (
        <div className={`${adminUi.alertWarn} mt-2 space-y-1`}>
          <p className="font-medium">{failureCopy.title}</p>
          <p className="text-sm">{failureCopy.detail}</p>
        </div>
      ) : null}
      {error ? <p className={`${adminUi.alertError} mt-2`}>{error}</p> : null}
    </div>
  );
}

export default function ScreeningJobs({
  jobs,
  jobMemberLabel,
  members,
  householdAffordability,
  docsAnchor: _docsAnchor,
  onReviewDocuments,
  applicationId,
  isSuperAdmin = false,
  isContestTest = false,
  onCorpiqStarted,
  onSoquijStarted,
}: {
  jobs: ApplicationJob[];
  jobMemberLabel: (memberId: number) => string;
  members?: ApplicationMember[];
  householdAffordability?: HouseholdAffordability | null;
  /** href to scroll to the documents section for "review document" links */
  docsAnchor?: string;
  onReviewDocuments?: (memberId: number, kind: "id" | "income") => void;
  applicationId?: number;
  isSuperAdmin?: boolean;
  isContestTest?: boolean;
  onCorpiqStarted?: (memberId: number) => void;
  onSoquijStarted?: (memberId: number) => void;
}) {
  const { locale } = useAdminLocaleContext();
  const { surfacesVisible } = useAdminContestUi();
  const c = copy(locale);
  const visibleJobs = jobs.filter((job) => !HIDDEN_SCREENING_JOB_TYPES.has(job.job_type));
  const memberById = new Map((members ?? []).map((member) => [member.id, member]));

  const corpiqRunning = jobs.filter(
    (job) =>
      job.job_type === "corpiq_screening" &&
      (job.status === "pending" || job.status === "running")
  );

  if (visibleJobs.length === 0 && isContestTest && surfacesVisible) {
    return <p className={adminUi.empty}>{c.practiceNote}</p>;
  }

  if (visibleJobs.length === 0 && !householdAffordability && !(isSuperAdmin && (members?.length ?? 0) > 0)) {
    return <p className={adminUi.empty}>{c.noJobs}</p>;
  }

  const byMember = new Map<number, ApplicationJob[]>();
  for (const job of visibleJobs) {
    const list = byMember.get(job.application_member_id) ?? [];
    list.push(job);
    byMember.set(job.application_member_id, list);
  }
  if (isSuperAdmin) {
    for (const member of members ?? []) {
      if (!byMember.has(member.id)) byMember.set(member.id, []);
    }
  }

  const groups = Array.from(byMember.entries());

  return (
    <div className="space-y-4">
      {corpiqRunning.length > 0 ? (
        <div className="rounded-lg border border-[var(--ml-line)] bg-[var(--ml-paper)] px-4 py-3 text-sm text-[var(--ml-ink)]">
          {corpiqRunning.map((job) => {
            const name = jobMemberLabel(job.application_member_id);
            const stage = localizeCorpiqStageLabel(
              parseCorpiqJobMessage(job.message),
              locale
            );
            return (
              <p key={job.id}>
                {locale === "fr" ? "ProprioEnquête" : "ProprioEnquête"}{" "}
                {job.status === "pending"
                  ? locale === "fr"
                    ? "en file"
                    : "queued"
                  : locale === "fr"
                    ? "en cours"
                    : "running"}{" "}
                - {name}
                {stage ? ` · ${stage}` : ""}
              </p>
            );
          })}
        </div>
      ) : null}
      {householdAffordability ? (
        <div className="rounded-lg border border-[var(--ml-line)] bg-[var(--ml-paper)]">
          <div className="px-4 py-3 sm:px-5">
            <GlanceTable
              rows={[householdAffordabilityGlance(householdAffordability, locale)]}
              locale={locale}
            />
          </div>
        </div>
      ) : null}
      {groups.map(([memberId, memberJobs]) => (
        <div key={memberId} className="rounded-lg border border-[var(--ml-line)] bg-[var(--ml-paper)]">
          <div className="admin-card-header">
            <p className="text-sm font-semibold text-[var(--ml-ink)]">
              {jobMemberLabel(memberId)}
            </p>
          </div>
          <div className="px-4 sm:px-5">
            <div className="border-b border-[var(--ml-line)] py-3">
              <DocumentsGlanceTable
                idJob={memberJobs.find((job) => job.job_type === "id_document_extract")}
                incomeJob={memberJobs.find((job) => job.job_type === "income_document_extract")}
                talJob={memberJobs.find((job) => job.job_type === "tal_screening")}
                soquijJob={memberJobs.find((job) => job.job_type === "soquij_screening")}
                locale={locale}
                formName={memberFormName(memberById.get(memberId))}
                onReviewDocuments={
                  onReviewDocuments
                    ? (kind) => onReviewDocuments(memberId, kind)
                    : undefined
                }
              />
            </div>
            {isSuperAdmin && applicationId ? (
              <CorpiqMemberControls
                applicationId={applicationId}
                memberId={memberId}
                member={memberById.get(memberId)}
                job={
                  jobs.find(
                    (job) =>
                      job.application_member_id === memberId &&
                      job.job_type === "corpiq_screening"
                  ) ?? memberJobs.find((job) => job.job_type === "corpiq_screening")
                }
                locale={locale}
                onStarted={
                  onCorpiqStarted
                    ? () => onCorpiqStarted(memberId)
                    : undefined
                }
              />
            ) : null}
            {isSuperAdmin && applicationId ? (
              <SoquijMemberControls
                applicationId={applicationId}
                memberId={memberId}
                job={
                  jobs.find(
                    (job) =>
                      job.application_member_id === memberId &&
                      job.job_type === "soquij_screening"
                  ) ?? memberJobs.find((job) => job.job_type === "soquij_screening")
                }
                locale={locale}
                onStarted={
                  onSoquijStarted
                    ? () => onSoquijStarted(memberId)
                    : undefined
                }
              />
            ) : null}
            {memberJobs
              .filter(
                (job) =>
                  job.job_type !== "id_document_extract" &&
                  job.job_type !== "income_document_extract" &&
                  job.job_type !== "corpiq_screening"
              )
              .map((job) => (
                <JobRow
                  key={job.id}
                  job={job}
                  locale={locale}
                  memberDocs={memberById.get(memberId)?.documents}
                  applicationId={applicationId}
                />
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
