import { getAdminToken } from "./adminAuth";
import type { StaffMedia } from "./unitMediaAdmin";
import { fetchStaffMediaBlob, staffMediaFileUrl } from "./unitMediaAdmin";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const MAX_UNIT_VIDEO_BYTES = 80 * 1024 * 1024;

export type StaffJanitor = {
  name: string | null;
  email: string | null;
  phone: string | null;
};

export type StaffBuildingCard = {
  id: number;
  name: string;
  address: string;
  cover_url: string | null;
  occupied_count: number;
  vacant_or_for_rent_count: number;
  open_ticket_count: number;
  renewals_in_progress_count: number;
  next_visit_at: string | null;
  janitor: StaffJanitor | null;
  active?: boolean;
};

export type StaffUnitRow = {
  id: number;
  unit_number: string;
  tenant_name: string | null;
  rent: number | null;
  lease_end: string | null;
  status: string;
  for_rent: boolean;
};

export type StaffBuildingDetail = StaffBuildingCard & {
  units: StaffUnitRow[];
  pending_media_count: number;
};

export type StaffUnitDetail = {
  id: number;
  building_id: number;
  building_name: string;
  building_address: string;
  unit_number: string;
  tenant: {
    name: string | null;
    phones: string[];
    emails: string[];
    is_vacant: boolean;
  };
  rent: number | null;
  new_rent: number | null;
  lease_start: string | null;
  lease_end: string | null;
  status: string;
  for_rent: boolean;
  listing_url: string | null;
  renewal: {
    id: number;
    status: string;
    status_label: string;
    current_rent: number | null;
    proposed_rent: number | null;
    agreed_rent: number | null;
    lease_start: string | null;
    lease_end: string | null;
  } | null;
  open_tickets: { id: number; title: string; status: string; urgent: boolean }[];
  upcoming_visits: {
    kind: string;
    id: number;
    starts_at: string;
    title: string;
    ticket_id: number | null;
    renewal_id: number | null;
  }[];
  media: StaffMedia[];
};

export type StaffActivityItem = {
  kind: string;
  id: number;
  at: string;
  title: string;
  unit_number: string | null;
  ticket_id: number | null;
  renewal_id: number | null;
  visit_id: number | null;
};

type ApiEnvelope<T> = {
  status: "success" | "error";
  message: string;
  data: T | null;
};

export type { StaffMedia };
export { fetchStaffMediaBlob, staffMediaFileUrl };

async function staffFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = typeof FormData !== "undefined" && init?.body instanceof FormData;
  if (init?.body && !isForm && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  const body = (await res.json()) as ApiEnvelope<T> & { detail?: string };
  if (!res.ok || body.status === "error" || body.data == null) {
    throw new Error(body.detail || body.message || res.statusText);
  }
  return body.data;
}

export function listStaffBuildings(query?: string) {
  const q = (query || "").trim();
  const suffix = q ? `?q=${encodeURIComponent(q)}` : "";
  return staffFetch<StaffBuildingCard[]>(`/buildings/staff${suffix}`);
}

export function getStaffBuilding(buildingId: number) {
  return staffFetch<StaffBuildingDetail>(`/buildings/staff/${buildingId}`);
}

export function listStaffBuildingMedia(buildingId: number, pendingOnly = false) {
  const suffix = pendingOnly ? "?pending=true" : "";
  return staffFetch<StaffMedia[]>(`/buildings/staff/${buildingId}/media${suffix}`);
}

export function listStaffBuildingActivity(buildingId: number) {
  return staffFetch<StaffActivityItem[]>(`/buildings/staff/${buildingId}/activity`);
}

export function getStaffUnit(unitId: number) {
  return staffFetch<StaffUnitDetail>(`/buildings/staff/units/${unitId}`);
}

export function uploadStaffUnitMedia(unitId: number, file: File) {
  const body = new FormData();
  body.append("file", file);
  return staffFetch<StaffMedia>(`/buildings/staff/units/${unitId}/media`, {
    method: "POST",
    body,
  });
}

export function isInactiveBuilding(card: Pick<StaffBuildingCard, "active">): boolean {
  return card.active === false;
}

export function videoExceedsLimit(file: File): boolean {
  return file.type.startsWith("video/") && file.size > MAX_UNIT_VIDEO_BYTES;
}

export function unitStatusKey(
  status: string
):
  | "myBuildingsStatusOccupied"
  | "myBuildingsStatusVacant"
  | "myBuildingsStatusForRent"
  | "myBuildingsStatusRenewal"
  | "myBuildingsStatusLeaving" {
  if (status === "vacant") return "myBuildingsStatusVacant";
  if (status === "for_rent") return "myBuildingsStatusForRent";
  if (status === "renewal_in_progress") return "myBuildingsStatusRenewal";
  if (status === "leaving") return "myBuildingsStatusLeaving";
  return "myBuildingsStatusOccupied";
}

export function mediaStatusKey(
  status: string
):
  | "myBuildingsMediaApproved"
  | "myBuildingsMediaRejected"
  | "myBuildingsMediaPending" {
  if (status === "approved") return "myBuildingsMediaApproved";
  if (status === "rejected") return "myBuildingsMediaRejected";
  return "myBuildingsMediaPending";
}
