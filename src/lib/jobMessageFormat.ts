/** Format application screening job messages for admin UI. */

import type { Locale } from "./i18n";

export type CorpiqJobPayload = {
  mode?: string;
  stage?: string;
  stage_label?: string;
  summary?: string;
  error?: string;
  error_code?: string;
  paid?: boolean;
  score?: number | null;
  risk_band?: string | null;
  risk_label?: string | null;
  points_before?: number | null;
  points_required?: number | null;
};

export function parseCorpiqJobMessage(message: string | null): CorpiqJobPayload | null {
  if (!message?.trim()) return null;
  try {
    return JSON.parse(message) as CorpiqJobPayload;
  } catch {
    return null;
  }
}

/** Live progress labels for the in-flight ProprioEnquête banner (FR/EN). */
const CORPIQ_STAGE_COPY: Record<string, { en: string; fr: string }> = {
  queued: { en: "Starting", fr: "Démarrage" },
  starting: { en: "Starting", fr: "Démarrage" },
  login: { en: "Signing in", fr: "Connexion" },
  invoice: { en: "Resuming unpaid invoice", fr: "Reprise facture impayée" },
  package: { en: "Selecting Basic package", fr: "Choix forfait Basic" },
  applicant: { en: "Filling applicant and consent", fr: "Candidat et consentement" },
  address: { en: "Filling current address", fr: "Adresse actuelle" },
  confirm: { en: "Confirming screening", fr: "Confirmation" },
  confirm_wait: { en: "Waiting after confirm", fr: "Attente après confirmation" },
  confirm_stop: { en: "Confirmation reached (no pay)", fr: "Confirmation (sans paiement)" },
  pay: { en: "Paying with PROPRIO points", fr: "Paiement points PROPRIO" },
  pay_wait: { en: "Waiting for report", fr: "Attente du rapport" },
  report: { en: "Reading report", fr: "Lecture du rapport" },
  mock: { en: "Mock ProprioEnquête", fr: "ProprioEnquête (simulation)" },
};

export function localizeCorpiqStageLabel(
  payload: CorpiqJobPayload | null,
  locale: Locale = "fr"
): string | null {
  if (!payload) return null;
  const mapped = payload.stage ? CORPIQ_STAGE_COPY[payload.stage] : undefined;
  if (mapped) return locale === "fr" ? mapped.fr : mapped.en;
  const raw = payload.stage_label?.trim();
  if (!raw) return null;
  return raw.replace(/\u2014/g, "-").replace(/—/g, "-");
}

/** Failures where Relancer is OK after a portal check (no double-charge risk from our side). */
export function corpiqSafeToRerunAfterPortalCheck(
  payload: CorpiqJobPayload | null
): boolean {
  const code = payload?.error_code || payload?.error || "";
  return (
    code === "stale_running" ||
    code === "worker_timeout" ||
    code === "confirm_hung" ||
    code === "portal_navigation" ||
    code === "stopped_before_pay" ||
    code === "insufficient_proprio_points"
  );
}

/** Admin-facing CORPIQ failure title + body (FR/EN). Prefer error_code over raw Playwright. */
export function formatCorpiqFailure(
  payload: CorpiqJobPayload | null,
  locale: Locale = "fr"
): { title: string; detail: string } | null {
  if (!payload) return null;
  const code = payload.error_code || payload.error || "";
  const fr = locale === "fr";

  const byCode: Record<string, { title: string; detail: string }> = {
    step_unchanged: {
      title: fr ? "Bloqué à l'étape candidat" : "Stuck on applicant step",
      detail: fr
        ? "Le portail n'a pas avancé après le formulaire. Ne relancez pas avant qu'un ops vérifie la session CORPIQ."
        : "The portal did not advance after the applicant form. Do not re-run until support checks the CORPIQ session.",
    },
    portal_navigation: {
      title: fr ? "Portail encore en chargement" : "Portal still loading",
      detail: fr
        ? "Le portail chargeait encore. Vérifiez facture ou rapport dans CORPIQ avant de relancer (évitez une deuxième enquête)."
        : "The portal was still loading. Check CORPIQ for invoice or report status before Re-run (avoid a second inquiry).",
    },
    paid_no_report: {
      title: fr ? "Payé sans rapport" : "Paid but report missing",
      detail: fr
        ? "Des points PROPRIO ont été débités mais le rapport n'a pas chargé. Ne relancez pas (double facturation). Demandez un backfill du rapport."
        : "PROPRIO points were deducted but the report did not load. Do not Re-run (that can charge again). Ask support to backfill the report.",
    },
    invoice_not_unpaid: {
      title: fr ? "Facture déjà réglée" : "Invoice already settled",
      detail: fr
        ? "La facture CORPIQ n'est pas impayée (déjà payée ou fermée). Ne payez pas à nouveau. Demandez d'attacher le rapport existant si besoin."
        : "CORPIQ opened an invoice that is not unpaid (already paid or closed). Do not pay again. Ask support to attach the existing report if needed.",
    },
    unpaid_invoice: {
      title: fr ? "Facture impayée" : "Unpaid invoice",
      detail: fr
        ? "Une facture CORPIQ est ouverte. Relancez pour la payer lorsque le mode live est activé."
        : "An unpaid CORPIQ invoice is open. Use Re-run to pay that invoice when live submit is armed.",
    },
    consent_missing: {
      title: fr ? "PDF de consentement manquant" : "Consent PDF missing",
      detail: fr
        ? "Le PDF de consentement crédit n'a pas pu être chargé. Vérifiez les documents du membre."
        : "Credit consent PDF could not be loaded. Check the member documents.",
    },
    portal_login: {
      title: fr ? "Connexion au portail échouée" : "Portal login failed",
      detail: fr
        ? "Connexion à ProprioEnquête impossible. Vérifiez les identifiants CORPIQ."
        : "Could not sign in to ProprioEnquête. Check CORPIQ credentials.",
    },
    points_unreadable: {
      title: fr ? "Solde de points illisible" : "Points balance unread",
      detail: fr
        ? "Impossible de lire le solde de points PROPRIO avant paiement. Paiement live refusé."
        : "Could not read the PROPRIO points balance before pay. Live submit refused.",
    },
    insufficient_proprio_points: {
      title: fr ? "Points PROPRIO insuffisants" : "Insufficient PROPRIO points",
      detail: (() => {
        const bal =
          payload.points_before === null || payload.points_before === undefined
            ? "?"
            : String(payload.points_before);
        const need =
          payload.points_required === null || payload.points_required === undefined
            ? "~1550"
            : `~${payload.points_required}`;
        return fr
          ? `Solde PROPRIO ${bal} - il faut ${need} pour le forfait Basic. Rechargez les points dans CORPIQ, puis Relancer.`
          : `PROPRIO balance ${bal} - need ${need} for Basic. Top up points in CORPIQ, then Re-run.`;
      })(),
    },
    stopped_before_pay: {
      title: fr ? "Arrêté avant paiement" : "Stopped before payment",
      detail: fr
        ? "Confirmation atteinte sans paiement."
        : "Reached confirmation but did not complete payment.",
    },
    invoice_stuck: {
      title: fr ? "Étape facture incomplète" : "Invoice step incomplete",
      detail: fr
        ? "Arrêt sur l'étape facture. Vérifiez si la facture est impayée avant de relancer."
        : "Stopped on the invoice step. Check whether the invoice is unpaid before Re-run.",
    },
    portal_error: {
      title: fr ? "Erreur portail" : "Portal error",
      detail: fr
        ? "ProprioEnquête s'est arrêté avant la fin. Vérifiez l'état du portail avant de relancer pour éviter une double facturation."
        : "ProprioEnquête stopped before finishing. Check the portal status before Re-run so you do not double-charge.",
    },
    worker_crash: {
      title: fr ? "Erreur technique" : "Technical error",
      detail: fr
        ? "Le worker s'est arrêté de façon inattendue. Vérifiez s'il existe une facture impayée avant de relancer."
        : "The credit check worker stopped unexpectedly. Check whether an unpaid invoice exists before Re-run.",
    },
    worker_timeout: {
      title: fr ? "Délai dépassé" : "Timed out",
      detail: fr
        ? "Le worker a atteint sa limite de temps. Vérifiez s'il existe une facture impayée dans CORPIQ avant de relancer."
        : "The credit check worker hit its time limit. Check CORPIQ for an unpaid invoice before Re-run.",
    },
    stale_running: {
      title: fr ? "Worker interrompu" : "Worker lost",
      detail: fr
        ? "La vérification était encore marquée en cours après l'arrêt du worker. Vérifiez s'il existe une facture impayée avant de relancer."
        : "This credit check was still marked running after the worker stopped. Check CORPIQ for an unpaid invoice before Re-run.",
    },
    confirm_hung: {
      title: fr ? "Confirmation bloquée" : "Confirm hung",
      detail: fr
        ? "ProprioEnquête est resté sur la confirmation avec un spinner. Vérifiez le portail avant de relancer (évitez une deuxième enquête)."
        : "ProprioEnquête stayed on confirmation with a loading spinner. Check the portal before Re-run (avoid a second inquiry).",
    },
  };

  if (code && byCode[code]) return byCode[code];

  // Prefer API stage_label/summary when already friendly; strip em dashes if any.
  const title = (payload.stage_label || (fr ? "Échec de la vérification" : "Credit check failed"))
    .replace(/\u2014/g, "-")
    .replace(/—/g, "-");
  const detail = (payload.summary || payload.error || "")
    .replace(/\u2014/g, "-")
    .replace(/—/g, "-");
  if (!detail && !payload.stage_label) return null;
  return { title, detail: detail || title };
}

export type TalMatchedParty = {
  role?: string;
  name?: string;
};

export type TalDossier = {
  dossier?: string;
  address?: string;
  detail_url?: string;
  case_status?: string;
  name_match?: boolean;
  matched_parties?: TalMatchedParty[];
  landlord_match?: boolean;
  landlord_parties?: TalMatchedParty[];
  intervenants?: TalMatchedParty[];
  detail_skipped?: boolean;
  detail_error?: string;
  /** Persisted Dropbox PDF for in-admin view (replaces Open on TAL). */
  pdf_document_id?: number;
};

export type TalSearch = {
  source?: string;
  search_precision?: string;
  status?: string;
  reason?: string;
  raw_address?: string;
  applicant_name?: string;
  dossier_count?: number;
  name_match_count?: number;
  landlord_mention_count?: number;
  elapsed_seconds?: number;
  building_detail_truncated?: boolean;
  input?: {
    postal?: string;
    civic?: string;
    apartment?: string | null;
    raw_address?: string;
  };
  dossiers?: TalDossier[];
};

export type TalScreeningPayload = {
  summary?: string;
  applicant_name?: string;
  searches?: TalSearch[];
  id_extract?: IdExtractSummary;
  error_code?: string;
  stage_label?: string;
  error?: string;
};

export type IdAddressCandidate = {
  source?: string;
  raw_address?: string;
  explicit_apartment?: string | null;
  confidence?: string;
  tal_ready?: boolean;
  tal_skip_reason?: string | null;
};

export type IdDocumentExtractPayload = {
  screening_context?: string;
  context_reason?: string;
  extract_addresses?: boolean;
  extract_name?: boolean;
  blur_front?: {
    laplacian_var?: number | null;
    quality?: string;
    accept_for_ocr?: boolean;
    should_retake?: boolean;
  } | null;
  blur_back?: IdDocumentExtractPayload["blur_front"];
  ocr_name?: string | null;
  barcode_name?: string | null;
  addresses?: IdAddressCandidate[];
  flags?: string[];
  name_mismatch?: boolean | null;
  pdf417_ok?: boolean;
  pdf417_variant?: string | null;
};

export type IdExtractSummary = {
  screening_context?: string;
  context_reason?: string;
  flags?: string[];
  name_mismatch?: boolean | null;
  ocr_name?: string | null;
  barcode_name?: string | null;
  pdf417_ok?: boolean;
  pdf417_variant?: string | null;
  address_sources?: string[];
};

export type IncomeDocumentExtractPayload = {
  document_type?: string;
  read_path?: string;
  employee_name?: string | null;
  employer_name?: string | null;
  pay_period_start?: string | null;
  pay_period_end?: string | null;
  pay_date?: string | null;
  hourly_rate?: number | null;
  hours?: number | null;
  gross_pay?: number | null;
  net_pay?: number | null;
  payslip_like?: boolean;
  flags?: string[];
  qc_markers?: string[];
  slip_count?: number;
  employers?: string[];
  slips?: Array<Record<string, unknown>>;
};

export function parseIdDocumentExtractMessage(
  message: string | null | undefined
): IdDocumentExtractPayload | null {
  if (!message?.trim().startsWith("{")) return null;
  try {
    const parsed = JSON.parse(message) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    if (!("screening_context" in obj) && !("flags" in obj) && !("addresses" in obj)) {
      return null;
    }
    return parsed as IdDocumentExtractPayload;
  } catch {
    return null;
  }
}

export function idExtractFlagLabel(flag: string, locale: Locale = "fr"): string {
  if (locale === "en") {
    if (flag === "blur_front") return "Front photo blurry";
    if (flag === "blur_back") return "Back photo blurry";
    if (flag === "non_canadian_id_context") return "Non-Canadian ID (passport)";
    if (flag === "address_not_in_canada") return "Address outside Canada (form)";
    if (flag === "name_only_verification") return "Name verification only";
    if (flag === "name_not_extracted") return "Name not read from ID";
    if (flag === "barcode_ocr_name_mismatch") return "PDF417 name ≠ OCR";
    if (flag.startsWith("address_skip:"))
      return `ID address skipped (${flag.split(":").slice(1).join(":")})`;
    return flag.replaceAll("_", " ");
  }
  if (flag === "blur_front") return "Photo recto floue";
  if (flag === "blur_back") return "Photo verso floue";
  if (flag === "non_canadian_id_context") return "Pièce non canadienne (passeport)";
  if (flag === "address_not_in_canada") return "Adresse hors Canada (formulaire)";
  if (flag === "name_only_verification") return "Vérification du nom seulement";
  if (flag === "name_not_extracted") return "Nom non lu sur la pièce";
  if (flag === "barcode_ocr_name_mismatch") return "Nom PDF417 ≠ OCR";
  if (flag.startsWith("address_skip:"))
    return `Adresse ID ignorée (${flag.split(":").slice(1).join(":")})`;
  return flag.replaceAll("_", " ");
}

export function parseIncomeDocumentExtractMessage(
  message: string | null | undefined
): IncomeDocumentExtractPayload | null {
  if (!message?.trim().startsWith("{")) return null;
  try {
    const parsed = JSON.parse(message) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    if (
      !("read_path" in obj) &&
      !("payslip_like" in obj) &&
      !("net_pay" in obj) &&
      !("employee_name" in obj)
    ) {
      return null;
    }
    // Avoid mistaking ID extract payloads
    if ("screening_context" in obj || "addresses" in obj) return null;
    return parsed as IncomeDocumentExtractPayload;
  } catch {
    return null;
  }
}

export function incomeExtractFlagLabel(flag: string, locale: Locale = "fr"): string {
  const fr: Record<string, string> = {
    payslip_not_recognized: "Ne ressemble pas à un talon de paie",
    name_mismatch_payslip_form: "Nom du talon différent du formulaire",
    name_partial_missing: "Nom du talon ne correspond pas pleinement au formulaire",
    employer_mismatch_form: "Employeur du talon ≠ contact RH",
    net_vs_declared_income: "Net du talon différent du revenu déclaré",
    net_vision_disagrees: "Net texte PDF ≠ relecture vision (vérifier le talon)",
    pay_math_inconsistent: "Calcul heures × taux incohérent",
    payslip_stale: "Date de paie trop ancienne (plus de 6 semaines)",
    payslip_date_in_future: "Date de paie dans le futur",
    payslip_stale_or_future: "Date de paie trop ancienne ou dans le futur",
    income_doc_missing: "Talon de paie manquant",
    income_doc_unreadable: "Talon de paie illisible",
    income_doc_partial: "Moins de 3 talons de paie téléversés",
    payslip_net_inconsistent_across_slips: "Nets différents entre talons de paie",
    employer_mismatch_across_slips: "Employeurs différents entre talons de paie",
    payslip_partial_not_recognized: "Au moins un talon de paie non reconnu",
    pay_period_assumed_weekly: "Période absente - mensuel estimé en hebdomadaire",
    pay_period_assumed_biweekly: "Période absente - mensuel estimé en bihebdomadaire",
  };
  const en: Record<string, string> = {
    payslip_not_recognized: "Does not look like a pay stub",
    name_mismatch_payslip_form: "Name on the pay stub doesn't match the application",
    name_partial_missing: "Pay stub name doesn't fully match the form name",
    employer_mismatch_form: "Pay stub employer doesn't match the HR contact",
    net_vs_declared_income: "Pay stub net differs from the income on the form",
    net_vision_disagrees: "PDF text net ≠ vision re-read (check the stub)",
    pay_math_inconsistent: "Hours × rate math doesn't add up",
    payslip_stale: "Pay date is older than 6 weeks",
    payslip_date_in_future: "Pay date is in the future",
    payslip_stale_or_future: "Pay date is older than 6 weeks or in the future",
    income_doc_missing: "Pay stub missing",
    income_doc_unreadable: "Pay stub unreadable",
    income_doc_partial: "Fewer than 3 pay stubs uploaded",
    payslip_net_inconsistent_across_slips: "Net pay differs between pay stubs",
    employer_mismatch_across_slips: "Different employers on the pay stubs",
    payslip_partial_not_recognized: "At least one pay stub not recognized",
    pay_period_assumed_weekly: "Pay period missing - monthly estimated as weekly",
    pay_period_assumed_biweekly: "Pay period missing - monthly estimated as biweekly",
  };
  const map = locale === "en" ? en : fr;
  return map[flag] || flag.replaceAll("_", " ");
}

export function uniqueIncomeFlags(payload: IncomeDocumentExtractPayload): string[] {
  const flags = payload.flags ?? [];
  const slipFlags = new Set(
    (payload.slips ?? []).flatMap((slip) => {
      const value = slip.flags;
      return Array.isArray(value) ? value.filter((flag): flag is string => typeof flag === "string") : [];
    })
  );
  return flags.filter((flag) => {
    if (slipFlags.has(flag)) return false;
    if (flag === "payslip_not_recognized" && payload.payslip_like === false) return false;
    return true;
  });
}

function photoQualityWord(quality: string | undefined, locale: Locale): string | null {
  if (quality === "sharp") return locale === "fr" ? "nette" : "clear";
  if (quality === "soft") return locale === "fr" ? "un peu floue" : "a bit soft";
  if (quality === "blurry") return locale === "fr" ? "floue - à revérifier" : "blurry - check the photo";
  return null;
}

/** Plain-language ID photo quality. Omits the back when none was uploaded. */
export function formatIdPhotoQuality(
  payload: { blur_front?: { quality?: string } | null; blur_back?: { quality?: string } | null },
  locale: Locale = "fr"
): string | null {
  const front = photoQualityWord(payload.blur_front?.quality, locale);
  const back = photoQualityWord(payload.blur_back?.quality, locale);
  if (!front && !back) return null;
  // Don't nag when the photo is already clear.
  if (front && payload.blur_front?.quality === "sharp" && !back) return null;
  const parts: string[] = [];
  if (front && payload.blur_front?.quality !== "sharp") {
    parts.push(locale === "fr" ? `Photo de la pièce : ${front}` : `ID photo: ${front}`);
  }
  if (back && payload.blur_back?.quality !== "sharp") {
    parts.push(locale === "fr" ? `Verso : ${back}` : `Back of ID: ${back}`);
  }
  return parts.length ? parts.join(" · ") : null;
}

export function formatIncomeExtractPreview(
  payload: IncomeDocumentExtractPayload,
  locale: Locale = "fr"
): string {
  const flags = payload.flags?.length
    ? ` · ${payload.flags.length} ${locale === "fr" ? "signal(s)" : "flag(s)"}`
    : "";
  if (payload.flags?.includes("income_doc_missing")) {
    return locale === "fr" ? `Talon de paie manquant${flags}` : `Pay stub missing${flags}`;
  }
  if (payload.flags?.includes("income_doc_unreadable")) {
    return locale === "fr"
      ? `Talon de paie illisible - vérification manuelle${flags}`
      : `Pay stub unreadable - manual review${flags}`;
  }
  if (payload.flags?.includes("payslip_not_recognized")) {
    return locale === "fr"
      ? `Document non reconnu comme talon de paie - vérification manuelle${flags}`
      : `Not recognized as a pay stub - manual review${flags}`;
  }
  if (payload.flags?.includes("payslip_partial_not_recognized")) {
    return locale === "fr"
      ? `Au moins un talon de paie non reconnu - vérification manuelle${flags}`
      : `At least one pay stub not recognized - manual review${flags}`;
  }
  const bits: string[] = [];
  if (payload.slip_count && payload.slip_count > 1) {
    bits.push(
      locale === "fr"
        ? `${payload.slip_count} talons de paie`
        : `${payload.slip_count} pay stubs`
    );
  }
  const employers = Array.isArray(payload.employers)
    ? payload.employers.filter((name) => typeof name === "string" && name.trim())
    : payload.employer_name
      ? [payload.employer_name]
      : [];
  if (employers.length >= 2) {
    bits.push(
      locale === "fr"
        ? `${employers.length} emplois : ${employers.join("; ")}`
        : `${employers.length} jobs: ${employers.join("; ")}`
    );
  } else if (employers[0]) {
    bits.push(employers[0]);
  }
  if (payload.net_pay != null) {
    bits.push(
      locale === "fr" ? `net ${payload.net_pay}` : `net ${payload.net_pay}`
    );
  }
  if (bits.length === 0) {
    return locale === "fr" ? `Vérification revenu${flags}` : `Income check${flags}`;
  }
  return `${bits.join(" · ")}${flags}`;
}

export function parseTalScreeningMessage(message: string | null | undefined): TalScreeningPayload | null {
  if (!message?.trim().startsWith("{")) return null;
  try {
    const parsed = JSON.parse(message) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    if (!("searches" in obj) && !("summary" in obj) && !("applicant_name" in obj)) {
      return null;
    }
    return parsed as TalScreeningPayload;
  } catch {
    return null;
  }
}

/** Prefer full address; fall back to postal / civic / apt parts. */
export function formatSearchAddress(
  input: TalSearch["input"] | undefined,
  locale: Locale = "fr"
): string | null {
  if (!input) return null;
  const raw = input.raw_address?.trim();
  if (raw) return raw;
  const aptWord = locale === "fr" ? "app." : "apt";
  const parts: string[] = [];
  if (input.civic?.trim()) parts.push(input.civic.trim());
  if (input.apartment != null && String(input.apartment).trim()) {
    parts.push(`${aptWord} ${String(input.apartment).trim()}`);
  }
  if (input.postal?.trim()) parts.push(input.postal.trim().toUpperCase());
  return parts.length ? parts.join(" · ") : null;
}

export function pluralCount(count: number, one: string, other: string): string {
  return `${count} ${count === 1 ? one : other}`;
}

/** Locale-aware TAL preview. Prefer structured fail/skip copy when there are no searches. */
export function formatTalScreeningPreview(
  payload: TalScreeningPayload,
  locale: Locale = "fr"
): string {
  const searches = payload.searches || [];
  if (searches.length === 0) {
    const failure = formatTalFailure(payload, locale);
    if (failure) {
      return failure.detail ? `${failure.title}: ${failure.detail}` : failure.title;
    }
    if (payload.summary?.trim()) return stripEmDashes(payload.summary.trim());
    return locale === "fr" ? "Aucun résultat TAL" : "No TAL results";
  }
  const completed = searches.filter((s) => s.status === "completed").length;
  const dossiers = searches.reduce(
    (sum, s) => sum + (s.dossier_count ?? s.dossiers?.length ?? 0),
    0
  );
  const tenantHits = searches.reduce((sum, s) => sum + (s.name_match_count ?? 0), 0);
  if (locale === "fr") {
    return `${pluralCount(searches.length, "adresse", "adresses")} · ${completed}/${searches.length} terminée(s) · ${pluralCount(dossiers, "dossier", "dossiers")}${tenantHits ? ` · ${pluralCount(tenantHits, "locataire", "locataires")}` : ""}`;
  }
  return `${pluralCount(searches.length, "address", "addresses")} · ${completed}/${searches.length} completed · ${pluralCount(dossiers, "dossier", "dossiers")}${tenantHits ? ` · ${pluralCount(tenantHits, "tenant match", "tenant matches")}` : ""}`;
}

/** Locale-aware SOQUIJ one-line preview for job list / glance. */
export function formatSoquijScreeningPreview(
  payload: SoquijScreeningPayload,
  locale: Locale = "fr"
): string {
  const failure = formatSoquijFailure(payload, locale);
  if (
    failure &&
    (payload.error_code ||
      payload.status === "failed" ||
      payload.status === "skipped")
  ) {
    return failure.detail ? `${failure.title}: ${failure.detail}` : failure.title;
  }
  const strong = payload.strong_match_count ?? 0;
  const respondents = payload.respondent_count ?? 0;
  const decisions = payload.decision_count ?? payload.decisions?.length ?? 0;
  if (locale === "fr") {
    if (decisions === 0) return "0 décision publiée";
    const bits = [pluralCount(decisions, "décision", "décisions")];
    if (strong) bits.push(`${strong} forte(s)`);
    if (respondents) bits.push(`${respondents} défendeur`);
    return bits.join(" · ");
  }
  if (decisions === 0) return "0 published decisions";
  const bits = [pluralCount(decisions, "decision", "decisions")];
  if (strong) bits.push(`${strong} strong`);
  if (respondents) bits.push(`${respondents} respondent`);
  return bits.join(" · ");
}

export function formatJobMessagePreview(
  jobType: string,
  message: string | null,
  locale: Locale = "fr"
): string {
  if (!message) return "—";
  if (jobType === "tal_screening") {
    const tal = parseTalScreeningMessage(message);
    if (tal) return formatTalScreeningPreview(tal, locale);
  }
  if (jobType === "soquij_screening") {
    const soquij = parseSoquijScreeningMessage(message);
    if (soquij) return formatSoquijScreeningPreview(soquij, locale);
  }
  if (jobType === "id_document_extract") {
    const idExtract = parseIdDocumentExtractMessage(message);
    if (idExtract) {
      const flagWord =
        locale === "fr"
          ? pluralCount(idExtract.flags?.length || 0, "signal", "signaux")
          : pluralCount(idExtract.flags?.length || 0, "flag", "flags");
      const flags = idExtract.flags?.length ? ` · ${flagWord}` : "";
      if (idExtract.name_mismatch) {
        return locale === "fr"
          ? `Nom différent du formulaire${flags}`
          : `Name differs from form${flags}`;
      }
      if (
        idExtract.flags?.includes("name_not_extracted") ||
        idExtract.flags?.includes("blur_front") ||
        idExtract.flags?.includes("blur_back")
      ) {
        return locale === "fr"
          ? `Pièce peu lisible - vérification manuelle${flags}`
          : `ID poorly readable - manual review${flags}`;
      }
      if (idExtract.pdf417_ok) {
        return `PDF417 (${idExtract.pdf417_variant || "ok"})${flags}`;
      }
      return `${idScreeningContextLabel(idExtract.screening_context, locale)}${flags}`;
    }
  }
  if (jobType === "income_document_extract") {
    const income = parseIncomeDocumentExtractMessage(message);
    if (income) return formatIncomeExtractPreview(income, locale);
  }
  if (jobType === "corpiq_screening") {
    const parsed = parseCorpiqJobMessage(message);
    if (parsed) {
      const bits: string[] = [];
      if (parsed.score != null) {
        const band = parsed.risk_label || parsed.risk_band;
        bits.push(
          locale === "fr"
            ? `Score ${parsed.score}${band ? ` (${band})` : ""}`
            : `Score ${parsed.score}${band ? ` (${band})` : ""}`
        );
      } else if (parsed.stage_label) {
        bits.push(parsed.stage_label);
      } else if (parsed.summary) {
        bits.push(parsed.summary);
      }
      if (parsed.mode === "mock") {
        bits.push(locale === "fr" ? "mock" : "mock");
      } else if (parsed.paid === true) {
        bits.push(locale === "fr" ? "payé" : "paid");
      } else if (parsed.mode === "dry_run" || parsed.paid === false) {
        bits.push(locale === "fr" ? "sans paiement" : "no payment");
      }
      if (bits.length) return bits.join(" · ");
    }
  }
  if (message.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(message) as { summary?: string };
      if (parsed.summary) return parsed.summary;
    } catch {
      /* fall through */
    }
    return locale === "fr"
      ? "Résultat détaillé (voir ci-dessous)"
      : "Detailed result (see below)";
  }
  return message.length > 180 ? `${message.slice(0, 177)}…` : message;
}

export function sourceLabel(source: string | undefined, locale: Locale = "fr"): string {
  if (locale === "en") {
    switch (source) {
      case "current_address":
        return "Form: current address";
      case "previous_address":
        return "Form: previous address";
      case "id_pdf417_address":
        return "ID (barcode)";
      case "id_front_ocr_address":
        return "ID (front)";
      case "id_back_ocr_address":
        return "ID (back)";
      case "id_sticker_address":
        return "ID (sticker)";
      case "income_doc_address":
        return "Proof of income";
      default:
        return source || "Address";
    }
  }
  switch (source) {
    case "current_address":
      return "Formulaire: adresse actuelle";
    case "previous_address":
      return "Formulaire: adresse précédente";
    case "id_pdf417_address":
      return "Pièce d'identité (code-barres)";
    case "id_front_ocr_address":
      return "Pièce d'identité (recto)";
    case "id_back_ocr_address":
      return "Pièce d'identité (verso)";
    case "id_sticker_address":
      return "Pièce d'identité (autocollant)";
    case "income_doc_address":
      return "Preuve de revenu";
    default:
      return source || "Adresse";
  }
}

/** Map TAL skip/fail reason codes to admin-facing copy. */
export function talReasonLabel(
  reason: string | undefined,
  source: string | undefined,
  locale: Locale = "fr"
): string {
  if (!reason) return "";
  const isPayslipAddressIssue =
    reason === "payslip_address_unusable" ||
    (source === "income_doc_address" &&
      ["missing_postal_code", "missing_civic_number", "empty_address"].includes(
        reason
      ));
  if (isPayslipAddressIssue) {
    return locale === "fr"
      ? "Aucune adresse utilisable trouvée sur le talon de paie"
      : "No usable address found on the pay stub";
  }
  if (locale === "en") {
    switch (reason) {
      case "missing_postal_code":
        return "Incomplete address: no postal code";
      case "missing_civic_number":
        return "Incomplete address: no street number";
      case "empty_address":
        return "No address provided";
      case "not_quebec":
        return "Outside Quebec: not searched";
      default:
        return reason;
    }
  }
  switch (reason) {
    case "missing_postal_code":
      return "Adresse incomplète: code postal manquant";
    case "missing_civic_number":
      return "Adresse incomplète: numéro civique manquant";
    case "empty_address":
      return "Aucune adresse fournie";
    case "not_quebec":
      return "Hors Québec: non recherchée";
    default:
      return reason;
  }
}

/** Legacy stub / non-screening job rows hidden from the admin Screening panel. */
export const HIDDEN_SCREENING_JOB_TYPES = new Set([
  "ai_id_check",
  "ai_social_check",
  "applicant_confirmation",
  "admin_notify",
]);

export function jobTypeLabel(jobType: string, locale: Locale = "fr"): string {
  switch (jobType) {
    case "tal_screening":
      return "TAL";
    case "id_document_extract":
      return locale === "fr" ? "Pièce d'identité" : "ID document";
    case "income_document_extract":
      return locale === "fr" ? "Talon de paie" : "Pay stub";
    case "soquij_screening":
      return "SOQUIJ";
    case "corpiq_screening":
      return locale === "fr" ? "ProprioEnquête" : "ProprioEnquête";
    case "admin_notify":
      return locale === "fr" ? "Notification admin" : "Admin notification";
    case "applicant_confirmation":
      return locale === "fr" ? "Confirmation demandeur" : "Applicant confirmation";
    default:
      return jobType;
  }
}

export function precisionLabel(precision: string | undefined, locale: Locale = "fr"): string {
  if (locale === "en") {
    switch (precision) {
      case "unit":
        return "unit only";
      case "building":
        return "whole building";
      default:
        return precision || "—";
    }
  }
  switch (precision) {
    case "unit":
      return "unité seulement";
    case "building":
      return "tout l'immeuble";
    default:
      return precision || "—";
  }
}

export function idScreeningContextLabel(
  context: string | undefined,
  locale: Locale = "fr"
): string {
  if (locale === "en") {
    switch (context) {
      case "canadian":
        return "Canadian ID (licence / RAMQ)";
      case "passport_only":
        return "Passport (name only)";
      case "none":
        return "No ID";
      default:
        return context || "—";
    }
  }
  switch (context) {
    case "canadian":
      return "Pièce canadienne (permis / RAMQ)";
    case "passport_only":
      return "Passeport (nom seulement)";
    case "none":
      return "Aucune pièce";
    default:
      return context || "—";
  }
}

// ── SOQUIJ ──────────────────────────────────────────────────────────────────

/** Public SOQUIJ home — captcha-free deep search URLs are not available. */
export const SOQUIJ_SEARCH_URL = "https://citoyens.soquij.qc.ca/";

export type SoquijDecision = {
  title?: string;
  parties?: string;
  date?: string;
  tribunal?: string;
  url?: string;
  dossier?: string;
  /** strong = given+family in parties; surname = family only; related = verify in decision */
  match_level?: "strong" | "surname" | "related" | null;
  /** True when match_level is strong (given + family in parties). */
  name_match?: boolean;
  /** 'respondent' = applicant was sued (red flag); 'plaintiff' = applicant sued someone */
  applicant_role?: "respondent" | "plaintiff";
  tribunal_rank?: number;
};

export type SoquijScreeningPayload = {
  query?: string;
  queries?: string[];
  status?: string;
  decision_count?: number;
  /** Decisions with given + family name in parties. */
  strong_match_count?: number;
  /** Decisions where the family name matched in parties (includes strong). */
  name_match_count?: number;
  /** Corporate / full-text SOQUIJ hits: open decision to verify. */
  related_count?: number;
  /** Decisions where the applicant appears as respondent/defendant. */
  respondent_count?: number;
  decisions?: SoquijDecision[];
  has_flags?: boolean;
  elapsed_seconds?: number;
  note?: string;
  mock?: boolean;
  summary?: string;
  reason?: string;
  error_code?: string;
  stage_label?: string;
  error?: string;
  cooldown_until?: number;
  cooldown_seconds_remaining?: number;
};

/** Fields that must be a string (or absent) in a SOQUIJ payload. */
const SOQUIJ_STRING_FIELDS = [
  "query", "status", "note", "reason", "summary", "error_code", "stage_label", "error",
] as const;

function stripEmDashes(value: string): string {
  return value.replace(/\u2014/g, "-").replace(/—/g, "-");
}

/** Admin-facing TAL fail/skip title + body (FR/EN). Prefer error_code over raw stacks. */
export function formatTalFailure(
  payload: TalScreeningPayload | null,
  locale: Locale = "fr"
): { title: string; detail: string } | null {
  if (!payload) return null;
  const code = payload.error_code || "";
  const fr = locale === "fr";
  const byCode: Record<string, { title: string; detail: string }> = {
    not_in_canada: {
      title: fr ? "Hors Canada" : "Outside Canada",
      detail: fr
        ? "Adresse hors Canada. TAL ne couvre que le Québec."
        : "Address is outside Canada. TAL only covers Quebec addresses.",
    },
    not_configured: {
      title: fr ? "TAL non configuré" : "TAL not configured",
      detail: fr
        ? "CAPTCHA_API_KEY ou worker Playwright manquant. Vérifiez la config avant de relancer."
        : "CAPTCHA_API_KEY or Playwright worker missing. Check config before Re-run.",
    },
    no_addresses: {
      title: fr ? "Aucune adresse" : "No addresses",
      detail: fr
        ? "Aucune adresse au dossier pour une recherche TAL."
        : "No addresses on file for TAL search.",
    },
    no_usable_address: {
      title: fr ? "Adresse inutilisable" : "No usable address",
      detail: fr
        ? "Aucune adresse Québec utilisable. Corrigez l'adresse puis relancez."
        : "No usable Quebec address. Fix the address, then Re-run.",
    },
    addresses_skipped: {
      title: fr ? "Adresses ignorées" : "Addresses skipped",
      detail: fr
        ? "Les adresses disponibles n'ont pas été recherchées (hors Québec ou incomplètes)."
        : "Available addresses were not searched (outside Quebec or incomplete).",
    },
    search_failed: {
      title: fr ? "Recherche TAL échouée" : "TAL search failed",
      detail: fr
        ? "Au moins une recherche d'adresse a échoué. Ouvrez le détail, puis relancez si besoin."
        : "At least one address search failed. Open the job for details, then Re-run if needed.",
    },
    portal_error: {
      title: fr ? "Erreur portail TAL" : "TAL portal error",
      detail: fr
        ? "Le site TAL n'a pas terminé de charger. Relancez quand le site est accessible."
        : "The TAL site did not finish loading. Re-run when the site is reachable.",
    },
    worker_timeout: {
      title: fr ? "Délai dépassé" : "Timed out",
      detail: fr
        ? "Le worker TAL a atteint sa limite de temps. Relancez quand le worker navigateur est libre."
        : "The TAL search worker hit its time limit. Re-run when the browser worker is free.",
    },
    worker_stopped: {
      title: fr ? "Worker interrompu" : "Worker stopped",
      detail: fr
        ? "Le worker TAL s'est arrêté avant d'écrire un résultat. Relancez quand il est en santé."
        : "The TAL worker stopped before writing a result. Re-run when the browser worker is healthy.",
    },
    worker_crash: {
      title: fr ? "Erreur technique" : "Technical error",
      detail: fr
        ? "Le worker TAL s'est arrêté de façon inattendue. Vérifiez les logs puis relancez."
        : "The TAL worker stopped unexpectedly. Check logs, then Re-run.",
    },
  };
  if (code && byCode[code]) return byCode[code];
  const title = stripEmDashes(
    payload.stage_label || (fr ? "Échec TAL" : "TAL failed")
  );
  const detail = stripEmDashes(payload.summary || payload.error || "");
  if (!detail && !payload.stage_label) return null;
  return { title, detail: detail || title };
}

/** Query string for a janitor to paste into SOQUIJ (primary, else queries). */
export function soquijManualSearchQuery(
  payload: SoquijScreeningPayload | null | undefined
): string | null {
  if (!payload) return null;
  const primary = typeof payload.query === "string" ? payload.query.trim() : "";
  if (primary) return primary;
  const fromList = (payload.queries ?? [])
    .map((q) => (typeof q === "string" ? q.trim() : ""))
    .filter(Boolean);
  return fromList[0] || null;
}

/** True when admin should offer the public SOQUIJ site for a manual check. */
export function soquijOffersManualSearch(
  payload: SoquijScreeningPayload | null | undefined
): boolean {
  if (!payload) return false;
  if (payload.error_code === "no_family_name") return false;
  const status = (payload.status || "").toLowerCase();
  if (status === "failed" || status === "skipped") return true;
  return Boolean(payload.error_code);
}

/** Short tip for party-name / TAL filters used by the worker. */
export function soquijManualSearchTip(locale: Locale = "fr"): string {
  return locale === "fr"
    ? "Nom des parties, tribunal TAL/RDL, ~10 dernières années."
    : "Party names (nom des parties), TAL/RDL tribunal, last ~10 years.";
}

/** Admin-facing SOQUIJ fail/skip title + body (FR/EN). Prefer error_code over raw stacks. */
export function formatSoquijFailure(
  payload: SoquijScreeningPayload | null,
  locale: Locale = "fr"
): { title: string; detail: string } | null {
  if (!payload) return null;
  const code = payload.error_code || "";
  const fr = locale === "fr";
  const byCode: Record<string, { title: string; detail: string }> = {
    no_family_name: {
      title: fr ? "Nom de famille manquant" : "No family name",
      detail: fr
        ? "Impossible de lancer SOQUIJ sans nom de famille."
        : "Cannot run SOQUIJ without a family name.",
    },
    search_failed: {
      title: fr ? "Recherche SOQUIJ échouée" : "SOQUIJ search failed",
      detail: fr
        ? "La recherche SOQUIJ s'est arrêtée. Vérifiez les logs du worker navigateur, puis relancez."
        : "SOQUIJ search stopped. Check browser worker logs, then Re-run.",
    },
    portal_error: {
      title: fr ? "Erreur portail SOQUIJ" : "SOQUIJ portal error",
      detail: fr
        ? "Le site SOQUIJ n'a pas terminé de charger. Relancez quand le site est accessible."
        : "The SOQUIJ site did not finish loading. Re-run when the site is reachable.",
    },
    usage_policy_block: {
      title: fr ? "SOQUIJ: politique d'utilisation" : "SOQUIJ usage policy block",
      detail: fr
        ? "SOQUIJ a refusé la recherche automatisée. N'enfilez pas tout de suite. Attendez quelques heures, ou cherchez le nom manuellement sur citoyens.soquij.qc.ca."
        : "SOQUIJ blocked this automated search. Do not re-run right away. Wait a few hours, or search the name manually on citoyens.soquij.qc.ca.",
    },
    captcha_error: {
      title: fr ? "Erreur captcha SOQUIJ" : "SOQUIJ captcha error",
      detail: fr
        ? "Le reCAPTCHA SOQUIJ n'a pas pu être résolu. Vérifiez CAPTCHA_API_KEY et les logs du worker, puis relancez une fois."
        : "SOQUIJ reCAPTCHA could not be solved. Check CAPTCHA_API_KEY and browser worker logs, then re-run once.",
    },
    worker_timeout: {
      title: fr ? "Délai dépassé" : "Timed out",
      detail: fr
        ? "Le worker SOQUIJ a atteint sa limite de temps. Relancez quand le worker navigateur est libre."
        : "The SOQUIJ search worker hit its time limit. Re-run when the browser worker is free.",
    },
    worker_stopped: {
      title: fr ? "Worker interrompu" : "Worker stopped",
      detail: fr
        ? "Le worker SOQUIJ s'est arrêté avant d'écrire un résultat. Relancez quand il est en santé."
        : "The SOQUIJ worker stopped before writing a result. Re-run when the browser worker is healthy.",
    },
    worker_crash: {
      title: fr ? "Erreur technique" : "Technical error",
      detail: fr
        ? "Le worker SOQUIJ s'est arrêté de façon inattendue. Vérifiez les logs puis relancez."
        : "The SOQUIJ worker stopped unexpectedly. Check logs, then Re-run.",
    },
    stale_running: {
      title: fr ? "SOQUIJ bloqué (auto-échec)" : "SOQUIJ stuck (auto-failed)",
      detail: fr
        ? "La tâche était encore « en cours » après un arrêt du worker. Relancez quand il est en santé."
        : "The job was still marked running after the worker likely died. Re-run when the browser worker is healthy.",
    },
  };
  let result: { title: string; detail: string } | null = null;
  if (code && byCode[code]) {
    result = byCode[code];
  } else {
    const title = stripEmDashes(
      payload.stage_label || (fr ? "Échec SOQUIJ" : "SOQUIJ failed")
    );
    const detail = stripEmDashes(
      payload.summary || payload.reason || payload.error || ""
    );
    if (!detail && !payload.stage_label) return null;
    result = { title, detail: detail || title };
  }

  const query = soquijManualSearchQuery(payload);
  if (query && soquijOffersManualSearch(payload) && code !== "no_family_name") {
    const tip = soquijManualSearchTip(locale);
    const manual = fr
      ? ` Recherche manuelle: « ${query} » sur citoyens.soquij.qc.ca (${tip})`
      : ` Manual search: “${query}” on citoyens.soquij.qc.ca (${tip})`;
    if (!result.detail.includes(query)) {
      result = { ...result, detail: `${result.detail}${manual}` };
    }
  }
  return result;
}

const VALID_APPLICANT_ROLES = new Set(["respondent", "plaintiff"]);

/** Fields that must be a string (or absent) within each decision entry. */
const SOQUIJ_DECISION_STRING_FIELDS = [
  "title", "parties", "date", "tribunal", "url", "dossier",
] as const;

function isStringOrAbsent(v: unknown): boolean {
  return v === undefined || v === null || typeof v === "string";
}

export function parseSoquijScreeningMessage(
  message: string | null | undefined
): SoquijScreeningPayload | null {
  if (!message?.trim().startsWith("{")) return null;
  try {
    const parsed = JSON.parse(message) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const obj = parsed as Record<string, unknown>;

    // Top-level string fields must not be non-string objects
    for (const field of SOQUIJ_STRING_FIELDS) {
      if (!isStringOrAbsent(obj[field])) return null;
    }

    // decision_count, name_match_count, respondent_count must be non-negative safe integers or absent
    for (const countField of [
      "decision_count",
      "name_match_count",
      "strong_match_count",
      "related_count",
      "respondent_count",
    ] as const) {
      if (obj[countField] !== undefined) {
        const dc = obj[countField];
        if (
          typeof dc !== "number" ||
          !Number.isInteger(dc) ||
          dc < 0 ||
          dc > Number.MAX_SAFE_INTEGER
        )
          return null;
      }
    }

    // boolean flags must be boolean or absent
    for (const flag of ["has_flags", "mock"] as const) {
      if (obj[flag] !== undefined && typeof obj[flag] !== "boolean") return null;
    }

    // decisions must be an array of well-shaped objects
    if (obj["decisions"] !== undefined) {
      if (!Array.isArray(obj["decisions"])) return null;
      for (const entry of obj["decisions"] as unknown[]) {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
        const d = entry as Record<string, unknown>;
        for (const field of SOQUIJ_DECISION_STRING_FIELDS) {
          if (!isStringOrAbsent(d[field])) return null;
        }
        if (d["name_match"] !== undefined && typeof d["name_match"] !== "boolean")
          return null;
        if (
          d["match_level"] !== undefined &&
          d["match_level"] !== null &&
          d["match_level"] !== "strong" &&
          d["match_level"] !== "surname" &&
          d["match_level"] !== "related"
        )
          return null;
        if (
          d["applicant_role"] !== undefined &&
          !VALID_APPLICANT_ROLES.has(d["applicant_role"] as string)
        )
          return null;
        if (d["tribunal_rank"] !== undefined && typeof d["tribunal_rank"] !== "number")
          return null;
      }
    }

    return obj as SoquijScreeningPayload;
  } catch {
    return null;
  }
}

export function tenantFromDossier(dossier: TalDossier): string | null {
  const matched = dossier.matched_parties?.find((p) => p.name)?.name;
  if (matched) return matched;
  const tenant = dossier.intervenants?.find((p) =>
    (p.role || "").toLowerCase().includes("locataire")
  );
  return tenant?.name || null;
}

export function landlordFromDossier(dossier: TalDossier): string | null {
  const matched = dossier.landlord_parties?.find((p) => p.name)?.name;
  if (matched) return matched;
  const landlord = dossier.intervenants?.find((p) =>
    (p.role || "").toLowerCase().includes("locateur")
  );
  return landlord?.name || null;
}
