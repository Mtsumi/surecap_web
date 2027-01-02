/** After-visit renewal steps: status words, 75% share, and API helpers. */

export const AFTER_VISIT_STATUS_WORDS: Record<string, { en: string; fr: string }> = {
  AD: { en: "notice to deliver", fr: "avis à remettre" },
  LR: {
    en: "notice delivered, tenant's 30 days to answer are running",
    fr: "avis remis, les 30 jours du locataire pour répondre courent",
  },
  EN: { en: "tenant refuses but stays", fr: "le locataire refuse mais reste" },
  AL: { en: "tenant leaving", fr: "le locataire quitte" },
  RC: { en: "tenant accepted", fr: "le locataire a accepté" },
};

export const LR_DELIVERED_MESSAGE = {
  en: "Status updated to LR: notice delivered, waiting up to 30 days for the tenant's answer.",
  fr: "Statut mis à jour à LR : avis remis, jusqu'à 30 jours pour la réponse du locataire.",
};

export function afterVisitStatusLabel(
  status: string | null | undefined,
  locale: "en" | "fr" = "en"
): string {
  const code = (status || "").trim().toUpperCase();
  const words = AFTER_VISIT_STATUS_WORDS[code];
  if (!code) return "—";
  if (!words) return code;
  return `${code} — ${words[locale]}`;
}

export function acceptedIncreaseShare(
  currentRent: number | null | undefined,
  proposedRent: number | null | undefined,
  acceptedRent: number | null | undefined
): number | null {
  if (currentRent == null || proposedRent == null || acceptedRent == null) return null;
  const requested = proposedRent - currentRent;
  if (requested <= 0) return acceptedRent >= currentRent ? 1 : 0;
  return (acceptedRent - currentRent) / requested;
}

export function acceptedIncreasePercent(share: number | null): number | null {
  if (share == null || !Number.isFinite(share)) return null;
  return Math.round(share * 100);
}
