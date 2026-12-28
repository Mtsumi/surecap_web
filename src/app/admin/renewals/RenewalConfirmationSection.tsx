"use client";

import { useEffect, useRef, useState } from "react";
import { adminMe } from "@/lib/adminApi";
import { adminUi } from "@/lib/adminUi";
import {
  cancelRenewalConfirmation,
  getRenewalConfirmation,
  openRenewalConfirmationPreview,
  remindRenewalConfirmation,
  sendRenewalConfirmation,
} from "@/lib/renewalConfirmationApi";
import {
  confirmationCanCancel,
  confirmationCanRemind,
  confirmationCanSend,
  confirmationMissingEmails,
  confirmationPlainStatus,
  confirmationSendBlocked,
  confirmationSignedProgress,
  confirmationSignerChipLabel,
  confirmationTenants,
  type RenewalConfirmationPrep,
} from "@/lib/renewalConfirmationHelpers";
import { formatActivityDateTime } from "@/lib/renewalPilotHelpers";
import { openRenewalFileInline } from "@/lib/renewalPilotApi";

const COPY = {
  en: {
    title: "Confirmation",
    status: "Status",
    loading: "Loading confirmation…",
    loadError: "Unable to load confirmation",
    signedProgress: "{signed} of {total} signed",
    missingEmails: "These tenants have no email, so the form cannot be sent:",
    noTemplate: "No confirmation form is available for this building and language.",
    signedFile: "Signed confirmation",
    view: "View",
    preview: "Preview form",
    send: "Send confirmation with DocuSeal",
    remind: "Remind unsigned tenants",
    cancel: "Cancel and send again",
    sendConfirm: "Send the confirmation form to:",
    cancelConfirm: "Cancel the current confirmation request? You can send it again after that.",
    previewError: "Unable to open the preview",
    fileError: "Unable to open file",
    actionError: "Unable to update confirmation",
  },
  fr: {
    title: "Confirmation",
    status: "Statut",
    loading: "Chargement de la confirmation…",
    loadError: "Impossible de charger la confirmation",
    signedProgress: "{signed} sur {total} ont signé",
    missingEmails:
      "Ces locataires n'ont pas de courriel, le formulaire ne peut pas être envoyé :",
    noTemplate:
      "Aucun formulaire de confirmation n'est disponible pour cet immeuble et cette langue.",
    signedFile: "Confirmation signée",
    view: "Voir",
    preview: "Aperçu du formulaire",
    send: "Envoyer la confirmation avec DocuSeal",
    remind: "Relancer les locataires non signés",
    cancel: "Annuler et renvoyer",
    sendConfirm: "Envoyer le formulaire de confirmation à :",
    cancelConfirm:
      "Annuler la demande de confirmation en cours? Vous pourrez la renvoyer ensuite.",
    previewError: "Impossible d'ouvrir l'aperçu",
    fileError: "Impossible d'ouvrir le fichier",
    actionError: "Impossible de mettre à jour la confirmation",
  },
} as const;

function chipClass(status: string): string {
  const key = status.trim().toLowerCase();
  if (key === "signed") {
    return "inline-flex rounded-md border border-[#c8e6d4] bg-[#e4f3eb] px-2 py-0.5 text-xs font-semibold text-[var(--ml-pine)]";
  }
  if (key === "opened") {
    return "inline-flex rounded-md border border-[#ecd9b8] bg-[#fbf3e3] px-2 py-0.5 text-xs font-semibold text-[var(--ml-amber)]";
  }
  if (key === "declined") {
    return "inline-flex rounded-md border border-[#e7c4c4] bg-[#fdf5f5] px-2 py-0.5 text-xs font-semibold text-[#7f1d1d]";
  }
  return "inline-flex rounded-md border border-[var(--ml-line)] px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]";
}

export function RenewalConfirmationSection({
  renewalId,
  refreshKey = 0,
  onChanged,
}: {
  renewalId: number;
  refreshKey?: number;
  onChanged?: () => void;
}) {
  const locale = "en" as const;
  const t = COPY[locale];
  const [prep, setPrep] = useState<RenewalConfirmationPrep | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const loadedIdRef = useRef<number | null>(null);
  const busyRef = useRef(false);

  async function load(isCancelled?: () => boolean) {
    const requestedId = renewalId;
    const stale = () =>
      Boolean(isCancelled?.()) || loadedIdRef.current !== requestedId;
    setError(null);
    try {
      const next = await getRenewalConfirmation(requestedId);
      if (stale()) return;
      setPrep(next);
      try {
        const me = await adminMe();
        if (stale()) return;
        setIsSuperAdmin(Boolean(me.is_super_admin));
      } catch (e) {
        if (stale()) return;
        setIsSuperAdmin(false);
        setError(e instanceof Error ? e.message : t.loadError);
      }
    } catch (e) {
      if (stale()) return;
      setError(e instanceof Error ? e.message : t.loadError);
    } finally {
      if (!stale()) setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    const switching = loadedIdRef.current !== renewalId;
    loadedIdRef.current = renewalId;
    if (switching) {
      setLoading(true);
      setPrep(null);
    }
    void load(() => cancelled);
    return () => {
      cancelled = true;
    };
    // Reload when the drawer unit changes or Activity is bumped after an action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renewalId, refreshKey]);

  async function runAction(action: () => Promise<unknown>) {
    if (busyRef.current) return;
    busyRef.current = true;
    const actionRenewalId = renewalId;
    setBusy(true);
    setError(null);
    try {
      await action();
      if (loadedIdRef.current !== actionRenewalId) return;
      await load();
      if (loadedIdRef.current !== actionRenewalId) return;
      onChanged?.();
    } catch (e) {
      if (loadedIdRef.current !== actionRenewalId) return;
      setError(e instanceof Error ? e.message : t.actionError);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const tenants = prep ? confirmationTenants(prep) : [];
  const progress = prep ? confirmationSignedProgress(prep) : { signed: 0, total: 0 };
  const missing = prep ? confirmationMissingEmails(prep) : [];
  const sendBlocked = prep ? confirmationSendBlocked(prep) : true;
  const showSend = Boolean(isSuperAdmin && prep && confirmationCanSend(prep));
  const showRemind = Boolean(isSuperAdmin && prep && confirmationCanRemind(prep));
  const showCancel = Boolean(isSuperAdmin && prep && confirmationCanCancel(prep));
  const showPreview = Boolean(isSuperAdmin && prep);
  const files = prep?.files ?? [];

  return (
    <section className="mt-6">
      <h3 className="font-bold">{t.title}</h3>
      {loading ? <p className="mt-2 text-sm text-slate-600">{t.loading}</p> : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {prep && !loading ? (
        <article className={`${adminUi.cardPad} mt-3`}>
          <p className={adminUi.fieldLabel}>{t.status}</p>
          <p className="mt-2 text-sm font-semibold">
            {confirmationPlainStatus(prep.confirmation_status)}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {t.signedProgress
              .replace("{signed}", String(progress.signed))
              .replace("{total}", String(progress.total))}
          </p>
          {tenants.length ? (
            <ul className="mt-3 space-y-2">
              {tenants.map((tenant) => (
                <li
                  key={tenant.key}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{tenant.name}</span>
                    <span className="block truncate text-xs text-slate-600">
                      {tenant.email?.trim() || "—"}
                    </span>
                  </span>
                  <span className={chipClass(tenant.status)}>
                    {confirmationSignerChipLabel(
                      tenant.status,
                      tenant.signed_at,
                      locale
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {missing.length ? (
            <p role="status" className={`${adminUi.alertWarn} mt-3`}>
              {t.missingEmails} {missing.join(", ")}
            </p>
          ) : null}
          {prep.docuseal && !prep.docuseal.template_available ? (
            <p role="status" className={`${adminUi.alertWarn} mt-3`}>
              {t.noTemplate}
            </p>
          ) : null}
          {files.length ? (
            <ul className="mt-3 space-y-2">
              {files.map((file) => (
                <li
                  key={file.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block truncate">
                      {file.original_filename || t.signedFile}
                    </span>
                    <span className="block text-xs text-slate-600">
                      {formatActivityDateTime(file.uploaded_at, locale) ?? "—"}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={adminUi.link}
                    onClick={() => {
                      const requestedId = renewalId;
                      openRenewalFileInline(requestedId, file.id).catch((e) => {
                        if (loadedIdRef.current !== requestedId) return;
                        setError(e instanceof Error ? e.message : t.fileError);
                      });
                    }}
                  >
                    {t.view}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {isSuperAdmin ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {showPreview ? (
                <button
                  type="button"
                  className={adminUi.btnSecondary}
                  disabled={busy || prep.docuseal?.template_available === false}
                  onClick={() => {
                    const requestedId = renewalId;
                    openRenewalConfirmationPreview(requestedId).catch((e) => {
                      if (loadedIdRef.current !== requestedId) return;
                      setError(e instanceof Error ? e.message : t.previewError);
                    });
                  }}
                >
                  {t.preview}
                </button>
              ) : null}
              {showSend ? (
                <button
                  type="button"
                  className={adminUi.btnPrimary}
                  disabled={busy || sendBlocked}
                  onClick={() => {
                    const lines = tenants
                      .map(
                        (tenant) =>
                          `${tenant.name} <${tenant.email?.trim() || "—"}>`
                      )
                      .join("\n");
                    if (!window.confirm(`${t.sendConfirm}\n${lines}`)) return;
                    void runAction(() => sendRenewalConfirmation(renewalId));
                  }}
                >
                  {t.send}
                </button>
              ) : null}
              {showRemind ? (
                <button
                  type="button"
                  className={adminUi.btnSecondary}
                  disabled={busy}
                  onClick={() =>
                    void runAction(() => remindRenewalConfirmation(renewalId))
                  }
                >
                  {t.remind}
                </button>
              ) : null}
              {showCancel ? (
                <button
                  type="button"
                  className={adminUi.btnDanger}
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(t.cancelConfirm)) return;
                    void runAction(() => cancelRenewalConfirmation(renewalId));
                  }}
                >
                  {t.cancel}
                </button>
              ) : null}
            </div>
          ) : null}
        </article>
      ) : null}
    </section>
  );
}
