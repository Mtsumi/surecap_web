/** Canadian postal / civic helpers — keep in sync with `tal_address`. */

export const CA_POSTAL_RE = /[A-Z]\d[A-Z]\s*\d[A-Z]\d/i;
/** Leading street number (and QC ``apt-civic`` like ``26-8200``). Sync with tal_address. */
const LEADING_APT_CIVIC_RE = /^\s*(\d{1,4})-(\d{1,5})\b/;
/** Digits may be glued to the street name while typing (``123Rue``); do not require \\b. */
const LEADING_CIVIC_RE = /^\s*(\d{1,5})(?!\d)/;

export function hasCanadianPostal(address: string): boolean {
  return CA_POSTAL_RE.test(address);
}

export function formattedAddressWithPostal(
  formatted: string,
  postal?: string | null
): string {
  const text = formatted.trim();
  if (hasCanadianPostal(text)) return text;
  const code = (postal || "").trim();
  if (code && text) return `${text}, ${code}`;
  return text || code;
}

/** Street / civic number from a Google-style formatted address. */
export function extractCivicNumber(address: string): string | null {
  const segment = address.split(",", 1)[0]?.trim() ?? "";
  const aptCivic = LEADING_APT_CIVIC_RE.exec(segment);
  if (aptCivic) {
    const left = aptCivic[1];
    const right = aptCivic[2];
    // Portfolio ranges like ``1070-1080`` — treat left as civic start, not apt.
    if (left.length >= 3 && left.length === right.length) {
      return left;
    }
    return right;
  }
  const match = LEADING_CIVIC_RE.exec(segment);
  return match ? match[1] : null;
}

export function hasStreetNumberInComponents(
  components: Array<{ long_name?: string; types?: string[] }> | undefined
): boolean {
  return Boolean(
    components?.some((component) => component.types?.includes("street_number"))
  );
}

export function isPickedCanadianAddress(
  _address: string,
  placeId?: string | null
): boolean {
  // Require a Places pick. Postal-only free text used to pass and then broke
  // CORPIQ civic parse (app 132: "200.6e avenue… H4G 2Z9").
  return Boolean((placeId || "").trim());
}

/** True when the pick includes a usable street / civic number. */
export function canadianAddressHasCivic(address: string): boolean {
  return Boolean(extractCivicNumber(address));
}

/** Prefer Places `street_number`, then leading civic in the formatted line. */
export function placeSelectionHasCivic(
  formattedAddress: string,
  components?: Array<{ long_name?: string; types?: string[] }>
): boolean {
  return (
    hasStreetNumberInComponents(components) || canadianAddressHasCivic(formattedAddress)
  );
}

/**
 * Google Autocomplete descriptions can include a civic (``123 Rue Coursol``) while
 * Place Details for the same ``place_id`` returns the route only. Prefer the
 * tapped description when it has a street number and details do not.
 */
export function resolvePickedAddress(opts: {
  detailsFormatted: string;
  predictionDescription: string;
  components?: Array<{ long_name?: string; types?: string[] }>;
}): { formatted: string; hasCivic: boolean } {
  const detailsFormatted = opts.detailsFormatted.trim();
  const predictionDescription = opts.predictionDescription.trim();
  if (placeSelectionHasCivic(detailsFormatted, opts.components)) {
    return { formatted: detailsFormatted, hasCivic: true };
  }
  if (extractCivicNumber(predictionDescription)) {
    const postalMatch = detailsFormatted.match(CA_POSTAL_RE);
    const formatted = formattedAddressWithPostal(
      predictionDescription,
      postalMatch?.[0] ?? null
    );
    return { formatted, hasCivic: true };
  }
  return { formatted: detailsFormatted, hasCivic: false };
}
