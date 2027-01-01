/** Renewal visit availability and booking invites: raw JSON on success. */

import { clearAdminToken, getAdminToken } from "./adminAuth";
import { AdminNetworkError, isAdminNetworkError } from "./adminFetchError";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export type AvailabilityWindow = {
  id?: number;
  weekday: number;
  start_time: string;
  end_time: string;
};

export type AvailabilityHours = {
  janitor_id: number;
  slot_minutes: number;
  windows: AvailabilityWindow[];
};

export type DateOverride = {
  id: number;
  janitor_id: number;
  date: string;
  start_time: string | null;
  end_time: string | null;
  blocked: boolean;
};

export type AvailabilitySlot = {
  starts_at: string;
  ends_at: string;
  available: boolean;
  tenant_name?: string | null;
  unit_number?: string | null;
  visit_id?: number | null;
};

export type AvailabilitySlots = {
  janitor_id: number;
  slots: AvailabilitySlot[];
};

export type BookingInviteRow = {
  renewal_id: number;
  unit_id: number;
  unit_number: string;
  tenant_names: string[];
  emails: string[];
  phones: string[];
  language: string;
  channel: string | null;
  reason?: string;
};

export type BookingInvitePreview = {
  building_id: number;
  janitor_id: number | null;
  eligible: BookingInviteRow[];
  skipped: BookingInviteRow[];
};

export type BookingInviteSendResult = {
  renewal_id: number;
  ok: boolean;
  reason?: string;
  email_result?: string;
  sms_result?: string;
  channel?: string;
  url?: string;
};

export type BookingInviteLink = {
  url: string;
  sms_body: string;
  phones: string[];
  language?: string;
  invite_status?: string;
};

export type BookingInviteSendResponse = {
  sent: number;
  failed: number;
  results: BookingInviteSendResult[];
};

function jsonHeaders(init?: RequestInit): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const token = getAdminToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (API_URL.includes("ngrok")) headers["ngrok-skip-browser-warning"] = "1";
  if (init?.headers) {
    Object.assign(headers, init.headers as Record<string, string>);
  }
  return headers;
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  const text = await res.text();
  if (text) {
    try {
      const body = JSON.parse(text) as { message?: unknown; detail?: unknown };
      if (typeof body?.message === "string" && body.message.trim()) {
        return body.message;
      }
      if (typeof body?.detail === "string" && body.detail.trim()) {
        return body.detail;
      }
    } catch {
      /* not JSON */
    }
    if (text.trim()) return text;
  }
  return fallback;
}

function redirectIfUnauthorized(status: number): void {
  if (status !== 401) return;
  clearAdminToken();
  if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
    window.location.href = "/admin/login";
  }
}

function withJanitor(path: string, janitorId?: number | null): string {
  if (janitorId == null) return path;
  const join = path.includes("?") ? "&" : "?";
  return `${path}${join}janitor_id=${janitorId}`;
}

async function bookingFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: jsonHeaders(init),
    });
  } catch (error) {
    if (isAdminNetworkError(error)) throw new AdminNetworkError();
    throw error;
  }

  if (res.status === 401) {
    redirectIfUnauthorized(401);
    throw new Error("Session expired");
  }

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Request failed"));
  }

  return (await res.json()) as T;
}

export type AvailabilityJanitor = {
  id: number;
  email: string;
  display_name: string | null;
};

export function listAvailabilityJanitors() {
  return bookingFetch<AvailabilityJanitor[]>("/admin/renewals/availability/janitors");
}

export function getAvailabilityPrompt() {
  return bookingFetch<{
    needed: boolean;
    reason: string | null;
    target_month: string | null;
  }>("/admin/renewals/availability/prompt");
}

export function getAvailabilityHours(janitorId?: number | null) {
  return bookingFetch<AvailabilityHours>(
    withJanitor("/admin/renewals/availability/hours", janitorId)
  );
}

export function putAvailabilityHours(body: {
  janitor_id?: number;
  slot_minutes?: number;
  windows: { weekday: number; start_time: string; end_time: string }[];
}) {
  return bookingFetch<AvailabilityHours>("/admin/renewals/availability/hours", {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function listAvailabilityOverrides(janitorId?: number | null) {
  return bookingFetch<DateOverride[]>(
    withJanitor("/admin/renewals/availability/overrides", janitorId)
  );
}

export function addAvailabilityOverride(body: {
  janitor_id?: number;
  date: string;
  start_time?: string;
  end_time?: string;
}) {
  return bookingFetch<DateOverride>("/admin/renewals/availability/overrides", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function deleteAvailabilityOverride(
  overrideId: number,
  janitorId?: number | null
) {
  return bookingFetch<{ id: number; deleted: boolean }>(
    withJanitor(`/admin/renewals/availability/overrides/${overrideId}`, janitorId),
    { method: "DELETE" }
  );
}

export function getAvailabilitySlots(janitorId?: number | null) {
  return bookingFetch<AvailabilitySlots>(
    withJanitor("/admin/renewals/availability/slots", janitorId)
  );
}

export type ScheduleEventType =
  | "availability"
  | "renewal_visit"
  | "maintenance_visit"
  | "day_off"
  | "inspection";

export type ScheduleEvent = {
  type: ScheduleEventType | string;
  starts_at: string;
  ends_at: string;
  title: string;
  building_name?: string | null;
  unit_number?: string | null;
  renewal_id?: number;
  ticket_id?: number;
  visit_id?: number;
  source?: string;
};

export type ScheduleFeed = {
  janitor_id: number;
  events: ScheduleEvent[];
};

export function getRenewalSchedule(
  start: string,
  end: string,
  janitorId?: number | null
) {
  const params = new URLSearchParams({ start, end });
  if (janitorId != null) params.set("janitor_id", String(janitorId));
  return bookingFetch<ScheduleFeed>(`/admin/renewals/schedule?${params.toString()}`);
}

export function bulkAvailabilityOverrides(body: {
  janitor_id?: number;
  dates: string[];
  windows: { start_time: string; end_time: string }[];
  day_off: boolean;
}) {
  return bookingFetch<{
    janitor_id: number;
    dates: string[];
    overrides: DateOverride[];
  }>("/admin/renewals/availability/overrides/bulk", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function clearAvailabilityOverridesForDate(
  date: string,
  janitorId?: number | null
) {
  const params = new URLSearchParams({ date });
  if (janitorId != null) params.set("janitor_id", String(janitorId));
  return bookingFetch<{ janitor_id: number; date: string; deleted: number }>(
    `/admin/renewals/availability/overrides?${params.toString()}`,
    { method: "DELETE" }
  );
}

export function previewBookingInvites(buildingId: number) {
  return bookingFetch<BookingInvitePreview>(
    `/admin/renewals/booking-invites/preview?building_id=${buildingId}`
  );
}

export function sendBookingInvites(renewalIds: number[]) {
  return bookingFetch<BookingInviteSendResponse>(
    "/admin/renewals/booking-invites/send",
    {
      method: "POST",
      body: JSON.stringify({ renewal_ids: renewalIds }),
    }
  );
}

export function getBookingInvite(renewalId: number) {
  return bookingFetch<BookingInviteLink>(
    `/admin/renewals/${renewalId}/booking-invite`
  );
}
