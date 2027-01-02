/** Renewals pilot API: raw JSON on success, envelope message on error. */

import { clearAdminToken, getAdminToken } from "./adminAuth";
import { openBlobInTab } from "./openBlobInTab";
import { triggerBlobDownload } from "./adminDocuments";
import { AdminNetworkError, isAdminNetworkError } from "./adminFetchError";
import type {
  RenewalActivityEvent,
  RenewalActivityFile,
} from "./renewalPilotHelpers";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export type RenewalVisitSetting = {
  admin_user_id: number;
  renewals_visits_enabled: boolean;
};

export type RenewalMobileSettings = {
  show_rents: boolean;
  letter_pdf: boolean;
  home_card: boolean;
};

export type RenewalMobileSettingKey = keyof RenewalMobileSettings;

export type RenewalActivityVisit = {
  id: number;
  starts_at: string | null;
  notes: string | null;
  status: string;
  janitor_id: number;
  janitor_name: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type RenewalActivity = {
  renewal_id: number;
  status: string;
  status_date: string | null;
  agreed_rent: number | null;
  confirmation_status: string | null;
  no_refusal_confirmed_at: string | null;
  visits: RenewalActivityVisit[];
  files: RenewalActivityFile[];
  events: RenewalActivityEvent[];
};

type FileDisposition = "inline" | "attachment";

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

function fileHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const token = getAdminToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (API_URL.includes("ngrok")) headers["ngrok-skip-browser-warning"] = "1";
  return headers;
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  const text = await res.text();
  if (text) {
    try {
      const body = JSON.parse(text) as { message?: unknown };
      if (typeof body?.message === "string" && body.message.trim()) {
        return body.message;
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

async function renewalPilotFetch<T>(path: string, init?: RequestInit): Promise<T> {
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

export function listRenewalVisitSettings() {
  return renewalPilotFetch<RenewalVisitSetting[]>("/admin/tasks/settings");
}

export function patchRenewalVisitSetting(
  adminUserId: number,
  renewalsVisitsEnabled: boolean
) {
  return renewalPilotFetch<RenewalVisitSetting>(
    `/admin/tasks/settings/${adminUserId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ renewals_visits_enabled: renewalsVisitsEnabled }),
    }
  );
}

export function getRenewalMobileSettings() {
  return renewalPilotFetch<RenewalMobileSettings>("/admin/tasks/settings/mobile");
}

export function patchRenewalMobileSettings(
  patch: Partial<RenewalMobileSettings>
) {
  return renewalPilotFetch<RenewalMobileSettings>("/admin/tasks/settings/mobile", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function getRenewalActivity(renewalId: number) {
  return renewalPilotFetch<RenewalActivity>(
    `/admin/renewals/${renewalId}/activity`
  );
}

export async function fetchRenewalFileBlob(
  renewalId: number,
  fileId: number,
  disposition: FileDisposition = "inline"
): Promise<Blob> {
  const url = new URL(
    `${API_URL}/admin/renewals/${renewalId}/files/${fileId}`
  );
  url.searchParams.set("disposition", disposition);

  let res: Response;
  try {
    res = await fetch(url.toString(), { headers: fileHeaders() });
  } catch (error) {
    if (isAdminNetworkError(error)) throw new AdminNetworkError();
    throw error;
  }

  if (res.status === 401) {
    redirectIfUnauthorized(401);
    throw new Error("Session expired");
  }

  if (!res.ok) {
    throw new Error(await readErrorMessage(res, "Download failed"));
  }

  const buffer = await res.arrayBuffer();
  if (buffer.byteLength === 0) throw new Error("Empty file");
  const type =
    res.headers.get("content-type")?.split(";")[0]?.trim() ||
    "application/octet-stream";
  return new Blob([buffer], { type });
}

export async function openRenewalFileInline(
  renewalId: number,
  fileId: number
): Promise<void> {
  await openBlobInTab(() => fetchRenewalFileBlob(renewalId, fileId, "inline"));
}

export async function downloadRenewalFile(
  renewalId: number,
  fileId: number,
  filename: string
): Promise<void> {
  const blob = await fetchRenewalFileBlob(renewalId, fileId, "attachment");
  triggerBlobDownload(blob, filename);
}

export type LeavingFollowupAnswer =
  | "might_stay"
  | "wants_to_stay"
  | "offer_refused";

export type LeavingTenantItem = {
  renewal_id: number;
  building_id: number;
  building_name: string | null;
  unit_id: number;
  unit_number: string | null;
  tenant_names: string[];
  lease_end: string | null;
  last_reminder_at: string | null;
  answer: LeavingFollowupAnswer | null;
  answer_note: string | null;
  answered_at: string | null;
};

export type RemovedLeavingTenantItem = LeavingTenantItem & { undo_until: string };

export function postLeavingFollowup(
  renewalId: number,
  answer: LeavingFollowupAnswer,
  note: string
) {
  return renewalPilotFetch<{ renewal_id: number; status: string; answer: string }>(
    `/admin/renewals/${renewalId}/leaving-followup`,
    {
      method: "POST",
      body: JSON.stringify({ answer, note: note.trim() || null }),
    }
  );
}

export function undoLeavingFollowup(renewalId: number) {
  return renewalPilotFetch<{ renewal_id: number; status: string }>(
    `/admin/renewals/${renewalId}/leaving-followup/undo`,
    { method: "POST" }
  );
}

export type DashboardTaskCategory =
  | "renewal"
  | "late_rent"
  | "inspection"
  | "other";

export type DashboardBuilding = {
  id: number;
  name: string;
};

export type DashboardIncreaseItem = {
  id: number;
  building_id: number;
  building_name: string;
  unit_id: number;
  unit_number: string;
  status: string;
  distribution_date: string | null;
  lease_end: string | null;
  days_until_distribution: number | null;
  overdue: boolean;
  current_rent: number | null;
};

export type DashboardMissingNoticeItem = {
  id: number;
  building_id: number;
  building_name: string;
  unit_id: number;
  unit_number: string;
  status: string;
  lease_end: string | null;
  current_rent: number | null;
  proposed_rent: number | null;
};

export type DashboardTaskItem = {
  id: number;
  task_type: string;
  category: DashboardTaskCategory;
  building_id: number;
  building_name: string | null;
  unit_id: number | null;
  unit_number: string | null;
  renewal_id: number | null;
  assignee_admin_user_id: number | null;
  due_at: string | null;
  status: string;
  title: string | null;
  created_at: string | null;
  done_at: string | null;
  days_left: number | null;
  days_late: number | null;
  overdue: boolean;
};

export type DashboardCounts = {
  needs_increase: number;
  needs_increase_overdue: number;
  missing_notice_date: number;
  tasks_total: number;
  tasks_overdue: number;
  tasks_by_type: Record<DashboardTaskCategory, number>;
};

export type DashboardApplicationStage =
  | "unfinished"
  | "pending_review"
  | "awaiting_credit_check";

export type DashboardApplicationItem = {
  id: number;
  status: string;
  applicant_name: string | null;
  building_id: number;
  building_name: string | null;
  unit_id: number;
  unit_number: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type DashboardApplicationsSection = {
  key: "applications";
  visible: boolean;
  counts: Record<DashboardApplicationStage, number> & { total: number };
  stages: Record<DashboardApplicationStage, DashboardApplicationItem[]>;
};

export type DashboardMaintenanceItem = {
  id: number;
  building_id: number;
  building_name: string | null;
  unit_id: number | null;
  unit_number: string | null;
  location_label: string | null;
  title: string | null;
  category: string | null;
  status: string;
  urgent: boolean;
  assigned_worker_id: number | null;
  opened_by_id: number | null;
  created_at: string | null;
};

export type DashboardMaintenanceSection = {
  key: "maintenance";
  visible: boolean;
  /** "all_open" for super admins, "waiting_on_me" for everyone else. */
  mode: "all_open" | "waiting_on_me";
  counts: { shown: number; open_visible: number; urgent: number };
  items: DashboardMaintenanceItem[];
};

export type DashboardRentMismatchItem = {
  renewal_id: number;
  building_id: number;
  building_name: string | null;
  unit_id: number;
  unit_number: string | null;
  unit_rent: number | null;
  renewal_current_rent: number | null;
  difference: number | null;
  status: string;
  lease_end: string | null;
};

export type DashboardRentMismatchSection = {
  key: "rent_mismatch";
  visible: boolean;
  count: number;
  items: DashboardRentMismatchItem[];
};

export type DashboardSection =
  | DashboardApplicationsSection
  | DashboardMaintenanceSection
  | DashboardRentMismatchSection;

export type StaffDashboardResponse = {
  window_days: number;
  is_super_admin: boolean;
  show_rents: boolean;
  buildings: DashboardBuilding[];
  counts: DashboardCounts;
  needs_increase: DashboardIncreaseItem[];
  missing_notice_date: DashboardMissingNoticeItem[];
  /** Null when this account does not get the list; missing on older API builds. */
  leaving_tenants?: LeavingTenantItem[] | null;
  /** Removed in the last 7 days; can still be undone. */
  leaving_tenants_removed?: RemovedLeavingTenantItem[] | null;
  tasks: DashboardTaskItem[];
  tasks_by_type: Record<DashboardTaskCategory, DashboardTaskItem[]>;
  /** Missing on API builds deployed before the extra sections. */
  sections?: DashboardSection[];
};

export function getStaffDashboard(params?: {
  building_id?: number | null;
  task_type?: string | null;
  window_days?: number;
}) {
  const query = new URLSearchParams();
  if (params?.building_id != null) {
    query.set("building_id", String(params.building_id));
  }
  if (params?.task_type) {
    query.set("task_type", params.task_type);
  }
  if (params?.window_days != null) {
    query.set("window_days", String(params.window_days));
  }
  const qs = query.toString();
  const path = qs ? "/admin/tasks/dashboard?" + qs : "/admin/tasks/dashboard";
  return renewalPilotFetch<StaffDashboardResponse>(path);
}
