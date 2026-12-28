/** Viewer device time zone and Montreal wall clock formatters for admin timestamps (FR/EN). */

const TORONTO = "America/Toronto";

function toValidDate(value: string | Date | null | undefined): Date | null {
  if (value == null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatAdminDateTime(
  value: string | Date | null | undefined,
  locale: "fr" | "en"
): string | null {
  const date = toValidDate(value);
  if (!date) return null;
  return date.toLocaleString(locale === "fr" ? "fr-CA" : "en-CA", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function formatMontrealDateTime(
  value: string | Date | null | undefined,
  locale: "fr" | "en"
): string | null {
  const date = toValidDate(value);
  if (!date) return null;
  const formatted = date.toLocaleString(locale === "fr" ? "fr-CA" : "en-CA", {
    timeZone: TORONTO,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${formatted} ET`;
}
