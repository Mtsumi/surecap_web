/** Month/week grid helpers for the admin Scheduling calendar. */

import {
  addCalendarDays,
  torontoDayKey,
  torontoTodayKey,
} from "./renewalVisitHelpers";

export type ScheduleView = "month" | "week";

export type ScheduleEventLike = {
  type: string;
  starts_at: string;
  title?: string;
};

export const SCHEDULE_EVENT_TYPES = [
  "availability",
  "renewal_visit",
  "maintenance_visit",
  "day_off",
  "inspection",
] as const;

export type ScheduleEventType = (typeof SCHEDULE_EVENT_TYPES)[number];

/** Legend colors keyed by event type so a new type can be added in one place. */
export const SCHEDULE_EVENT_COLORS: Record<
  ScheduleEventType,
  { className: string }
> = {
  availability: {
    className: "border-[#c8e6d4] bg-[#e4f3eb] text-[var(--ml-pine)]",
  },
  renewal_visit: {
    className: "border-[#c5d4ea] bg-[#e8eef8] text-[#1e4a86]",
  },
  maintenance_visit: {
    className: "border-[#f0d0b0] bg-[#fbe8d6] text-[#b45309]",
  },
  day_off: {
    className: "border-[#d6d3cd] bg-[#eceae4] text-[var(--ml-steel)]",
  },
  inspection: {
    className: "border-[#d8c4ea] bg-[#f3e8fb] text-[#6b21a8]",
  },
};

function parseDayKey(dayKey: string): { year: number; month: number; day: number } | null {
  const [year, month, day] = dayKey.split("-").map(Number);
  if (!year || !month || !day) return null;
  return { year, month, day };
}

/** Monday = 0 … Sunday = 6, using the calendar date itself. */
export function mondayIndex(dayKey: string): number {
  const parts = parseDayKey(dayKey);
  if (!parts) return 0;
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12));
  return (utc.getUTCDay() + 6) % 7;
}

export function startOfWeekMonday(dayKey: string): string {
  return addCalendarDays(dayKey, -mondayIndex(dayKey));
}

export function weekDays(dayKey: string): string[] {
  const start = startOfWeekMonday(dayKey);
  return Array.from({ length: 7 }, (_, index) => addCalendarDays(start, index));
}

/** Six Monday-start weeks covering the month that contains dayKey. */
export function monthGridDays(dayKey: string): string[] {
  const parts = parseDayKey(dayKey);
  if (!parts) return [];
  const first = `${parts.year}-${String(parts.month).padStart(2, "0")}-01`;
  const start = startOfWeekMonday(first);
  return Array.from({ length: 42 }, (_, index) => addCalendarDays(start, index));
}

export function visibleScheduleRange(
  view: ScheduleView,
  cursor: string
): { start: string; end: string } {
  const days = view === "month" ? monthGridDays(cursor) : weekDays(cursor);
  return { start: days[0] ?? cursor, end: days[days.length - 1] ?? cursor };
}

export function daysInclusive(from: string, to: string): string[] {
  const start = from <= to ? from : to;
  const end = from <= to ? to : from;
  const days: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    days.push(cursor);
    cursor = addCalendarDays(cursor, 1);
    if (days.length > 62) break;
  }
  return days;
}

export function shiftMonth(dayKey: string, delta: number): string {
  const parts = parseDayKey(dayKey);
  if (!parts) return dayKey;
  const utc = new Date(Date.UTC(parts.year, parts.month - 1 + delta, 1, 12));
  const year = utc.getUTCFullYear();
  const month = String(utc.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

export function shiftWeek(dayKey: string, delta: number): string {
  return addCalendarDays(startOfWeekMonday(dayKey), delta * 7);
}

export function formatMonthTitle(dayKey: string, locale: "fr" | "en"): string {
  const parts = parseDayKey(dayKey);
  if (!parts) return dayKey;
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, 1, 12));
  return utc.toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatWeekTitle(
  dayKey: string,
  locale: "fr" | "en"
): string {
  const days = weekDays(dayKey);
  const start = days[0];
  const end = days[6];
  if (!start || !end) return dayKey;
  const loc = locale === "fr" ? "fr-CA" : "en-CA";
  const startParts = parseDayKey(start);
  const endParts = parseDayKey(end);
  if (!startParts || !endParts) return `${start} – ${end}`;
  const startDate = new Date(
    Date.UTC(startParts.year, startParts.month - 1, startParts.day, 12)
  );
  const endDate = new Date(
    Date.UTC(endParts.year, endParts.month - 1, endParts.day, 12)
  );
  const startLabel = startDate.toLocaleDateString(loc, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const endLabel = endDate.toLocaleDateString(loc, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${startLabel} – ${endLabel}`;
}

export function groupScheduleEventsByDay<T extends ScheduleEventLike>(
  events: T[]
): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const event of events) {
    const day = torontoDayKey(event.starts_at);
    if (!day) continue;
    const list = grouped.get(day);
    if (list) list.push(event);
    else grouped.set(day, [event]);
  }
  for (const list of Array.from(grouped.values())) {
    list.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  }
  return grouped;
}

export function scheduleEventClass(type: string): string {
  if (type in SCHEDULE_EVENT_COLORS) {
    return SCHEDULE_EVENT_COLORS[type as ScheduleEventType].className;
  }
  return "border-[var(--ml-line)] bg-[var(--ml-paper)] text-[var(--ml-ink)]";
}

export function scheduleEventLabel(
  type: string,
  locale: "fr" | "en"
): string {
  if (type === "availability") return locale === "fr" ? "Disponible" : "Availability";
  if (type === "renewal_visit") {
    return locale === "fr" ? "Visite de renouvellement" : "Renewal visit";
  }
  if (type === "maintenance_visit") {
    return locale === "fr" ? "Visite d’entretien" : "Maintenance visit";
  }
  if (type === "day_off") return locale === "fr" ? "Congé" : "Day off";
  if (type === "inspection") return locale === "fr" ? "Inspection" : "Inspection";
  return type;
}

export function todayCursor(now: Date = new Date()): string {
  return torontoTodayKey(now);
}

export function isSameMonth(dayKey: string, cursor: string): boolean {
  return dayKey.slice(0, 7) === cursor.slice(0, 7);
}

export function scheduleEventHref(event: {
  type: string;
  renewal_id?: number | null;
  ticket_id?: number | null;
}): string | null {
  if (event.type === "renewal_visit" && event.renewal_id != null) {
    return `/admin/renewals?renewal=${event.renewal_id}`;
  }
  if (event.type === "maintenance_visit" && event.ticket_id != null) {
    return `/admin/maintenance/${event.ticket_id}`;
  }
  return null;
}

export function torontoMinutes(iso: string): number | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Toronto",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const minute = Number(parts.find((part) => part.type === "minute")?.value);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  return hour * 60 + minute;
}

export const WEEK_START_MINUTES = 7 * 60;
export const WEEK_END_MINUTES = 20 * 60;

export function weekEventBox(
  startsAt: string,
  endsAt: string
): { top: number; height: number } | null {
  const start = torontoMinutes(startsAt);
  const end = torontoMinutes(endsAt);
  if (start == null || end == null) return null;
  const span = WEEK_END_MINUTES - WEEK_START_MINUTES;
  const clampedStart = Math.min(Math.max(start, WEEK_START_MINUTES), WEEK_END_MINUTES);
  const clampedEnd = Math.min(Math.max(end, clampedStart + 15), WEEK_END_MINUTES);
  return {
    top: ((clampedStart - WEEK_START_MINUTES) / span) * 100,
    height: Math.max(((clampedEnd - clampedStart) / span) * 100, 4),
  };
}
