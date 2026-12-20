/** Plain-language hints for Steve's renewal status codes and days-left labels. */

export const RENEWAL_STATUS_HINTS: Record<string, string> = {
  AV: "Distribution date coming",
  AD: "To distribute",
  AL: "To rent",
  EN: "In negotiation",
  LR: "Received, waiting 30 days",
  R: "Re-leased",
  RC: "Renewal concluded",
  FIX: "Rent fixing",
  RN: "Request served",
  TAL: "Waiting for hearing date for rent fixing",
  DD: "Deadline passed, no increase this year",
};

const PARSER_NOTE =
  /^(?:Lease renewal|Tenant info) row \d+ [^:]+: .+$/i;

export function renewalStatusHint(status: string | null | undefined): string | null {
  const code = (status || "").trim().toUpperCase();
  return RENEWAL_STATUS_HINTS[code] ?? null;
}

export function renewalDaysLeftHint(
  value: number | string | null | undefined
): string | null {
  if (typeof value === "number") {
    return value < 0
      ? "Deadline passed"
      : "Days remaining in this status window";
  }
  if (value === "NA") return "No countdown for this status";
  if (value === "VAC") return "Availability date has passed";
  if (value === "Entrer date") return "Enter the status date";
  return null;
}

export function visibleRenewalNotes(notes: string | null | undefined): string | null {
  if (!notes) return null;
  const kept = notes
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part && !PARSER_NOTE.test(part));
  return kept.length ? kept.join("; ") : null;
}
