/** Renewals pilot API: raw JSON on success, envelope message on error. */

import { clearAdminToken, getAdminToken } from "./adminAuth";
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
  const blob = await fetchRenewalFileBlob(renewalId, fileId, "inline");
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadRenewalFile(
  renewalId: number,
  fileId: number,
  filename: string
): Promise<void> {
  const blob = await fetchRenewalFileBlob(renewalId, fileId, "attachment");
  triggerBlobDownload(blob, filename);
}
