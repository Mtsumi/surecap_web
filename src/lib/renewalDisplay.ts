/** Display helpers for lease-renewal admin rows that may have missing rents or dates. */

export function formatRenewalMoney(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `$${value.toFixed(2)}`;
}

export function formatRenewalValue(value: string | number | null | undefined): string {
  if (value == null || value === "") return "—";
  return String(value);
}
