import { getAdminToken } from "./adminAuth";
import type { AdminUser } from "./adminApi";
import { hasAnyRole } from "./maintenanceAdmin";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export type StaffMedia = {
  id: number;
  unit_id: number;
  building_id: number;
  unit_number: string | null;
  kind: string;
  content_type: string;
  filename: string;
  status: string;
  reject_reason: string | null;
  url: string;
  thumb_url: string | null;
  uploaded_by_name: string | null;
  building_name: string | null;
  created_at: string | null;
  reviewed_at: string | null;
};

export type StaffMediaBulkResult = {
  approved: number;
  rejected: number;
  skipped: number;
};

type ApiEnvelope<T> = {
  status: "success" | "error";
  message: string;
  data: T | null;
};

export function canApproveUnitMedia(user: AdminUser | null | undefined): boolean {
  if (!user?.active) return false;
  if (user.is_super_admin) return true;
  return hasAnyRole(user, ["assistant_property_manager"]);
}

export function staffMediaFileUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

async function staffFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init?.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  const body = (await res.json()) as ApiEnvelope<T> & { detail?: string };
  if (!res.ok || body.status === "error" || body.data == null) {
    throw new Error(body.detail || body.message || res.statusText);
  }
  return body.data;
}

export function listPendingUnitMedia() {
  return staffFetch<StaffMedia[]>("/buildings/staff/media/pending");
}

export function approveUnitMedia(mediaId: number) {
  return staffFetch<StaffMedia>(`/buildings/staff/media/${mediaId}/approve`, {
    method: "POST",
  });
}

export function rejectUnitMedia(mediaId: number, reason: string) {
  return staffFetch<StaffMedia>(`/buildings/staff/media/${mediaId}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function bulkApproveUnitMedia(ids: number[]) {
  return staffFetch<StaffMediaBulkResult>("/buildings/staff/media/bulk-approve", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export function bulkRejectUnitMedia(ids: number[], reason: string) {
  return staffFetch<StaffMediaBulkResult>("/buildings/staff/media/bulk-reject", {
    method: "POST",
    body: JSON.stringify({ ids, reason }),
  });
}

export async function fetchStaffMediaBlob(path: string): Promise<string> {
  const token = getAdminToken();
  const res = await fetch(staffMediaFileUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error("Could not load media");
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
