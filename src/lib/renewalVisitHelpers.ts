/** Date, slot, and invite-result helpers for renewal visit booking. */

export const TORONTO_TZ = "America/Toronto";

export const VISIT_SLOT_MINUTES = [15, 20, 30] as const;

export const WEEKDAY_LABELS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const WEEKDAY_LABELS_FR = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
] as const;

export type WeeklyWindowDraft = {
  start_time: string;
  end_time: string;
};

const SKIP_REASONS = new Set([
  "excluded",
  "status is not AD",
  "new rent is not set",
  "already has a booked visit",
  "no janitor",
  "already invited",
  "no email and no phone",
]);

export type SlotLike = {
  starts_at: string;
  ends_at?: string;
  available?: boolean;
};

export type InviteSendResultLike = {
  ok: boolean;
  reason?: string | null;
  email_result?: string | null;
  sms_result?: string | null;
  url?: string | null;
};

function parseInstant(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Calendar day in Toronto as YYYY-MM-DD. */
export function torontoDayKey(iso: string): string | null {
  const date = parseInstant(iso);
  if (!date) return null;
  return date.toLocaleDateString("en-CA", { timeZone: TORONTO_TZ });
}

export function torontoTodayKey(now: Date = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: TORONTO_TZ });
}

/** Add calendar days to a YYYY-MM-DD key without depending on the device zone. */
export function addCalendarDays(dayKey: string, days: number): string {
  const [year, month, day] = dayKey.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + days, 12));
  const yyyy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(utc.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function nextTorontoDays(count = 14, now: Date = new Date()): string[] {
  const start = torontoTodayKey(now);
  return Array.from({ length: count }, (_, index) => addCalendarDays(start, index));
}

export function groupSlotsByTorontoDay<T extends SlotLike>(
  slots: T[]
): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const slot of slots) {
    const day = torontoDayKey(slot.starts_at);
    if (!day) continue;
    const list = grouped.get(day);
    if (list) list.push(slot);
    else grouped.set(day, [slot]);
  }
  for (const list of Array.from(grouped.values())) {
    list.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  }
  return grouped;
}

export function formatTorontoTime(
  iso: string,
  locale: "fr" | "en"
): string | null {
  const date = parseInstant(iso);
  if (!date) return null;
  return date.toLocaleTimeString(locale === "fr" ? "fr-CA" : "en-CA", {
    timeZone: TORONTO_TZ,
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatTorontoDateTime(
  iso: string,
  locale: "fr" | "en"
): string | null {
  const date = parseInstant(iso);
  if (!date) return null;
  return date.toLocaleString(locale === "fr" ? "fr-CA" : "en-CA", {
    timeZone: TORONTO_TZ,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDayChip(
  dayKey: string,
  locale: "fr" | "en"
): { weekday: string; day: string } {
  const [year, month, day] = dayKey.split("-").map(Number);
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12));
  const loc = locale === "fr" ? "fr-CA" : "en-CA";
  return {
    weekday: utcNoon.toLocaleDateString(loc, { weekday: "short", timeZone: "UTC" }),
    day: utcNoon.toLocaleDateString(loc, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }),
  };
}

/** Staff preview heading: weekday plus calendar date, e.g. Wednesday, December 30. */
export function formatPreviewDay(dayKey: string, locale: "fr" | "en"): string {
  const [year, month, day] = dayKey.split("-").map(Number);
  if (!year || !month || !day) return dayKey;
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12));
  return utcNoon.toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function weekdayLabel(weekday: number, locale: "fr" | "en"): string {
  const labels = locale === "fr" ? WEEKDAY_LABELS_FR : WEEKDAY_LABELS;
  return labels[weekday] ?? String(weekday);
}

function minutesOf(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** Client-side weekly hours check. Adjacent windows that touch are allowed. */
export function weeklyHoursSaveError(
  windowsByDay: WeeklyWindowDraft[][],
  locale: "fr" | "en" = "en"
): string | null {
  const fr = locale === "fr";
  for (const day of windowsByDay) {
    const parsed: { start: number; end: number }[] = [];
    for (const window of day) {
      const start = minutesOf(window.start_time);
      const end = minutesOf(window.end_time);
      if (start == null || end == null) {
        return fr
          ? "Entrez une heure de début et de fin valides."
          : "Enter a valid start and end time.";
      }
      if (end <= start) {
        return fr
          ? "L’heure de fin doit être après l’heure de début."
          : "End time must be after start time.";
      }
      parsed.push({ start, end });
    }
    parsed.sort((a, b) => a.start - b.start || a.end - b.end);
    for (let index = 1; index < parsed.length; index += 1) {
      const prev = parsed[index - 1];
      const current = parsed[index];
      if (current.start === prev.start && current.end === prev.end) {
        return fr
          ? "Les mêmes heures sont inscrites deux fois le même jour."
          : "The same hours are listed twice on one day.";
      }
      if (current.start < prev.end) {
        return fr
          ? "Les plages d’un même jour ne peuvent pas se chevaucher."
          : "Hours on the same day cannot overlap.";
      }
    }
  }
  return null;
}

export function formatInviteSendSummary(sent: number, failed: number): string {
  return `Sent ${sent}, ${failed} failed`;
}

export function joinList(values: string[] | null | undefined): string {
  const items = (values ?? []).map((value) => value.trim()).filter(Boolean);
  return items.length ? items.join(", ") : "—";
}

export function skipReasonLabel(reason: string | null | undefined): string {
  const text = (reason ?? "").trim();
  if (!text) return "Skipped";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function channelBit(
  kind: "email" | "text",
  status: string | null | undefined
): string | null {
  if (!status) return null;
  if (status === "sent") return `${kind} sent`;
  if (status.startsWith("skipped")) return `${kind} skipped`;
  if (status === "failed") return `${kind} failed`;
  return `${kind} ${status}`;
}

export function inviteSendRowLabel(result: InviteSendResultLike): string {
  if (result.ok) {
    const bits = [
      channelBit("email", result.email_result),
      channelBit("text", result.sms_result),
    ].filter((bit): bit is string => Boolean(bit));
    return bits.length ? bits.join(", ") : "Sent";
  }
  const reason = (result.reason ?? "").trim();
  if (reason && SKIP_REASONS.has(reason)) {
    return `Skipped: ${reason}`;
  }
  return reason ? `Failed: ${reason}` : "Failed";
}

export function isInviteSkipReason(reason: string | null | undefined): boolean {
  return Boolean(reason && SKIP_REASONS.has(reason));
}

export function inviteResultCopyUrl(
  result: InviteSendResultLike | null | undefined
): string | null {
  if (!result?.ok) return null;
  const url = (result.url ?? "").trim();
  return url || null;
}
