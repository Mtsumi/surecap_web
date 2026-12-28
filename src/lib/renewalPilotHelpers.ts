/** Pure helpers for the renewals pilot Team switches and drawer activity. */

import type { AdminUser } from "./adminApi";
import { formatAdminDateTime, formatMontrealDateTime } from "./adminDateTime";
import { userRoles } from "./maintenanceAdmin";

const OFFSET_RE = /(?:Z|[+-]\d{2}:\d{2}|[+-]\d{4})$/i;

export type RenewalActivityEvent = {
  id: number;
  from_status: string | null;
  to_status: string | null;
  note: string | null;
  actor_admin_user_id: number | null;
  actor_name: string | null;
  created_at: string | null;
};

export type RenewalActivityFile = {
  id: number;
  kind: string;
  original_filename: string;
  content_type: string | null;
  byte_size: number;
  uploaded_at: string | null;
  uploaded_by_id: number | null;
  uploaded_by_name: string | null;
};

export type TenantAnswer = {
  label: "Accepted" | "Refused, wants to stay" | "Leaving";
  status: "RC" | "EN" | "AL";
  created_at: string | null;
  actor_name: string | null;
  note: string | null;
  agreed_rent: number | null;
};

const ANSWER_LABELS: Record<"RC" | "EN" | "AL", TenantAnswer["label"]> = {
  RC: "Accepted",
  EN: "Refused, wants to stay",
  AL: "Leaving",
};

/** Active property administrators who are not super admins get the visits switch. */
export function showsRenewalVisitsSwitch(
  user: Pick<AdminUser, "active" | "is_super_admin" | "maintenance_role"> & {
    extra_maintenance_roles?: string[] | null;
  }
): boolean {
  if (!user.active || user.is_super_admin) return false;
  return userRoles(user).includes("property_administrator");
}

/**
 * Parse an activity timestamp only when it includes an explicit offset.
 * Values without a zone are left unparsed so the UI does not guess.
 */
export function parseActivityTimestamp(
  value: string | null | undefined
): Date | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed || !OFFSET_RE.test(trimmed)) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function formatActivityDateTime(
  value: string | null | undefined,
  locale: "fr" | "en" = "en"
): string | null {
  const date = parseActivityTimestamp(value);
  if (!date) return null;
  return formatAdminDateTime(date, locale);
}

export function formatVisitDateTime(
  value: string | null | undefined,
  locale: "fr" | "en" = "en"
): string | null {
  const date = parseActivityTimestamp(value);
  if (!date) return null;
  return formatMontrealDateTime(date, locale);
}

export function confirmationStatusLabel(
  status: string | null | undefined
): string {
  const key = (status ?? "").trim().toLowerCase();
  if (key === "not_needed") return "Not needed";
  if (key === "pending") return "Pending";
  if (key === "sent") return "Sent";
  if (key === "signed") return "Signed";
  return status?.trim() || "Not needed";
}

export function visitStatusLabel(status: string | null | undefined): string {
  const key = (status ?? "").trim().toLowerCase();
  if (key === "booked") return "Booked";
  if (key === "completed") return "Completed";
  if (key === "cancelled") return "Cancelled";
  return status?.trim() || "—";
}

function eventTime(event: RenewalActivityEvent): number | null {
  const date = parseActivityTimestamp(event.created_at);
  return date ? date.getTime() : null;
}

function deliveryCutoffMs(
  files: RenewalActivityFile[],
  events: RenewalActivityEvent[]
): number | null {
  const times: number[] = [];
  for (const file of files) {
    if (file.kind !== "letter_delivery_proof") continue;
    const date = parseActivityTimestamp(file.uploaded_at);
    if (date) times.push(date.getTime());
  }
  for (const event of events) {
    if ((event.to_status ?? "").toUpperCase() !== "LR") continue;
    const time = eventTime(event);
    if (time != null) times.push(time);
  }
  if (!times.length) return null;
  return Math.min(...times);
}

function delivered(
  files: RenewalActivityFile[],
  events: RenewalActivityEvent[]
): boolean {
  if (files.some((file) => file.kind === "letter_delivery_proof")) return true;
  return events.some((event) => (event.to_status ?? "").toUpperCase() === "LR");
}

/** Latest RC / EN / AL event after letter delivery. */
export function deriveTenantAnswer(activity: {
  events: RenewalActivityEvent[];
  files: RenewalActivityFile[];
  agreed_rent: number | null;
}): TenantAnswer | null {
  const events = activity.events ?? [];
  const files = activity.files ?? [];
  if (!delivered(files, events)) return null;

  const cutoff = deliveryCutoffMs(files, events);
  const ranked = [...events].sort((a, b) => {
    const aTime = eventTime(a) ?? 0;
    const bTime = eventTime(b) ?? 0;
    if (bTime !== aTime) return bTime - aTime;
    return b.id - a.id;
  });

  for (const event of ranked) {
    const status = (event.to_status ?? "").trim().toUpperCase();
    if (status !== "RC" && status !== "EN" && status !== "AL") continue;
    const time = eventTime(event);
    if (cutoff != null && time != null && time < cutoff) continue;
    if (cutoff != null && time == null) continue;
    return {
      label: ANSWER_LABELS[status],
      status,
      created_at: event.created_at,
      actor_name: event.actor_name,
      note: event.note,
      agreed_rent: status === "RC" ? activity.agreed_rent : null,
    };
  }
  return null;
}
