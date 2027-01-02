/** Agent visit requests: shared types, Montreal time helpers and the tenant's public API. */

export type VisitStatus =
  | "pending"
  | "needs_calendar"
  | "pick_time"
  | "confirmed"
  | "cancelled"
  | "expired";

export type AgentVisit = {
  id: number;
  unit_id: number;
  status: VisitStatus;
  starts_at: string;
  /** From 30 minutes before the visit to its end, once the janitor was alerted. */
  keys_unlocked?: boolean;
  /** The visit ended and the agent has not said whether the keys were put back. */
  needs_keys_answer?: boolean;
};

export type TenantVisit = {
  building_address: string;
  unit_number: string;
  agent: string;
  status: VisitStatus;
  starts_at: string;
  locale: "fr" | "en" | null;
  calendar_days: string[];
};

export type VisitLocale = "fr" | "en";

const TIME_ZONE = "America/Toronto";
const tag = (locale: VisitLocale) => (locale === "fr" ? "fr-CA" : "en-CA");

/** Montreal calendar date of an instant, as YYYY-MM-DD. */
export function montrealDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export function formatTime(iso: string, locale: VisitLocale): string {
  return new Intl.DateTimeFormat(tag(locale), {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

/** Day label from YYYY-MM-DD. Noon UTC keeps the same date everywhere. */
export function formatDay(day: string, locale: VisitLocale): string {
  return new Intl.DateTimeFormat(tag(locale), {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(`${day}T12:00:00Z`));
}

export function formatWhen(iso: string, locale: VisitLocale): string {
  return `${formatDay(montrealDay(iso), locale)}, ${formatTime(iso, locale)}`;
}

/** Slots grouped by Montreal day, in the order received. */
export function groupSlotsByDay(slots: string[]): { day: string; slots: string[] }[] {
  const days = new Map<string, string[]>();
  for (const slot of slots) {
    const day = montrealDay(slot);
    days.set(day, [...(days.get(day) ?? []), slot]);
  }
  return Array.from(days, ([day, list]) => ({ day, slots: list }));
}

export const CALENDAR_HOURS = Array.from({ length: 13 }, (_, i) => i + 8); // 8:00 to 21:00

export function hourKey(day: string, hour: number): string {
  return `${day}T${String(hour).padStart(2, "0")}`;
}

/** Mark the whole day unavailable, or clear it when it already is. */
export function toggleDay(selected: Set<string>, day: string): Set<string> {
  const keys = CALENDAR_HOURS.map((hour) => hourKey(day, hour));
  const next = new Set(selected);
  const full = keys.every((key) => next.has(key));
  keys.forEach((key) => (full ? next.delete(key) : next.add(key)));
  return next;
}

export type TenantAction = "approve" | "decline" | "calendar" | "cancel";

export async function tenantVisitRequest(
  token: string,
  action?: TenantAction,
  body: object = {}
): Promise<TenantVisit> {
  const api = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
  const url = `${api}/public/agent-visit/${encodeURIComponent(token)}${action ? `/${action}` : ""}`;
  const res = await fetch(url, {
    cache: "no-store",
    ...(action && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!res.ok) throw new Error(String(res.status));
  return ((await res.json()) as { data: TenantVisit }).data;
}
