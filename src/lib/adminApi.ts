import { clearAdminToken, getAdminToken } from "./adminAuth";
import { AdminNetworkError, isAdminNetworkError } from "./adminFetchError";
import type { AgentVisit } from "./agentVisits";
import type { MemberDocument } from "./adminDocuments";
import type { JanitorReviewChecklist } from "./janitorChecklist";

export type {
  JanitorReviewChecklist,
  MemberChecklistFlags,
  SoquijManualResult,
} from "./janitorChecklist";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type ApiEnvelope<T> = {
  status: "success" | "error";
  message: string;
  data: T | null;
};

export type AdminUser = {
  id: number;
  email: string;
  display_name: string | null;
  is_super_admin: boolean;
  active: boolean;
  must_change_password: boolean;
  maintenance_role: string | null;
  janitor_building_ids: number[] | null;
  /** #323: extra roles (permissions are the union) and extra login emails. */
  extra_maintenance_roles?: string[] | null;
  login_emails?: string[] | null;
  created_at: string;
  updated_at: string;
  /** Rental agent profile (maintenance_role "rental_agent"). */
  agent_agency?: string | null;
  agent_phone?: string | null;
  agent_app_access?: boolean;
  agent_access_expires_on?: string | null;
  agent_door_code_set_at?: string | null;
  agent_door_code_renew_by?: string | null;
  agent_door_code_expired?: boolean;
  /** Only on the Team list (super admins). */
  agent_door_code?: string | null;
};

/** Agent fields sent on Team create / edit. */
export type AgentProfileInput = {
  agent_agency?: string | null;
  agent_phone?: string | null;
  agent_app_access?: boolean;
  agent_access_expires_on?: string | null;
  agent_door_code?: string | null;
};

/** One logged change to a team member's role or access. */
export type AdminUserRoleChange = {
  id: number;
  user_id: number;
  changed_by_id: number | null;
  changed_by_email: string | null;
  changed_at: string;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
};

export type AdminLoginResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  must_change_password: boolean;
};

export type ApplicationListItem = {
  id: number;
  status: string;
  given_name: string | null;
  family_name: string | null;
  email: string | null;
  applicant_name?: string | null;
  unit_id: number;
  unit_number: string;
  building_id: number;
  building_name: string;
  created_at: string;
  credit_check_requested_at?: string | null;
  accepted_at?: string | null;
  rejection_email_sent_at?: string | null;
  updated_at?: string | null;
  is_contest_test?: boolean;
};

export type ApplicationMember = {
  id: number;
  application_id: number;
  role: string;
  member_status: string;
  invited_name: string | null;
  invited_email: string | null;
  given_name: string | null;
  family_name: string | null;
  date_of_birth: string | null;
  email: string | null;
  phone: string | null;
  current_address: string | null;
  previous_address: string | null;
  current_address_lived_from: string | null;
  current_address_lived_to: string | null;
  previous_address_lived_from: string | null;
  previous_address_lived_to: string | null;
  address_not_in_canada: boolean | null;
  lease_in_name: boolean | null;
  housing_status?: "renting" | "own_home" | null;
  move_in_date: string | null;
  landlord_phone: string | null;
  hr_phone: string | null;
  landlord_name: string | null;
  hr_name: string | null;
  employer_name: string | null;
  previous_landlord_phone: string | null;
  previous_landlord_name: string | null;
  no_previous_landlord_contact?: boolean;
  referral_source: string | null;
  facebook_url: string | null;
  linkedin_url: string | null;
  employment_type?: string | null;
  monthly_net_income?: number | null;
  additional_income_kind?: string | null;
  additional_monthly_net_income?: number | null;
  documents?: MemberDocument[];
  identity?: MemberIdentityStatus | null;
  credit_consent_signed?: boolean;
  credit_consent_signature_pending?: boolean;
  can_upload_documents?: boolean;
};

export type MemberIdentityStatus = {
  applies: boolean;
  ready_for_accept: boolean;
  id_document_id?: number | null;
  selfie_document_id?: number | null;
  id_viewed: boolean;
  met_in_person?: boolean | null;
  visited_or_met?: boolean | null;
  selfie_requested: boolean;
  selfie_uploaded: boolean;
  selfie_accepted?: boolean;
  match_status?: string | null;
  match_notes?: string | null;
  blocking_reason?: string | null;
  confirmed_at?: string | null;
  confirmed_by?: string | null;
};

export type HouseholdAffordability = {
  rent: number | null;
  declared_monthly: number | null;
  declared_ratio: number | null;
  declared_tone: string;
  declared_label: string;
  ocr_monthly: number | null;
  ocr_note: string | null;
  ocr_ratio: number | null;
  ocr_tone: string;
  ocr_label: string;
};

export type ApplicationDetail = {
  id: number;
  unit_id: number;
  status: string;
  given_name: string | null;
  family_name: string | null;
  date_of_birth: string | null;
  email: string | null;
  phone: string | null;
  current_address: string | null;
  previous_address: string | null;
  current_address_lived_from: string | null;
  current_address_lived_to: string | null;
  previous_address_lived_from: string | null;
  previous_address_lived_to: string | null;
  address_not_in_canada: boolean | null;
  lease_in_name: boolean | null;
  housing_status?: "renting" | "own_home" | null;
  move_in_date: string | null;
  renting_with_others: boolean | null;
  landlord_phone: string | null;
  hr_phone: string | null;
  landlord_name: string | null;
  hr_name: string | null;
  employer_name: string | null;
  previous_landlord_phone: string | null;
  previous_landlord_name: string | null;
  no_previous_landlord_contact?: boolean;
  landlord_email: string | null;
  hr_email: string | null;
  referral_source: string | null;
  facebook_url: string | null;
  linkedin_url: string | null;
  employment_type?: string | null;
  monthly_net_income?: number | null;
  additional_income_kind?: string | null;
  additional_monthly_net_income?: number | null;
  rejection_reason: string | null;
  accept_note?: string | null;
  rejection_email_locale?: string | null;
  rejection_email_subject?: string | null;
  rejection_email_body?: string | null;
  rejection_email_sent_at?: string | null;
  created_at: string;
  updated_at: string;
  unit_number: string;
  civic_number: string | null;
  building_id: number;
  building_name: string;
  building_address: string;
  members?: ApplicationMember[];
  roommate_count?: number;
  has_guarantor?: boolean;
  summary_pdf_available?: boolean;
  dropbox_dossier_ready?: boolean;
  unit_rent?: number | null;
  unit_amenities?: Record<string, boolean | number | string> | null;
  household_affordability?: HouseholdAffordability | null;
  guarantor_offer_sent_at?: string | null;
  /** E-N2: when the incomplete-draft ops nudge was emailed. */
  draft_nudge_sent_at?: string | null;
  /** When the applicant/invitee 24h incomplete reminder was emailed. */
  applicant_draft_nudge_sent_at?: string | null;
  /** E-U3: TAL/SOQUIJ flags that should be visible before Accept. */
  screening_concerns?: string[];
  screening_reviews?: string[];
  janitor_review_checklist?: JanitorReviewChecklist | null;
  credit_check_requested_at?: string | null;
  accepted_at?: string | null;
  janitor_reviewed_at?: string | null;
  /** True while draft/collecting/submitted — ops may attach ID/income docs. */
  docs_editable?: boolean;
  is_contest_test?: boolean;
};

export type UploadQuality = {
  level: "ok" | "warn" | "fail";
  flags: string[];
  message?: string | null;
  upload_generation: number;
};

export type AdminMemberUploadResult = {
  application: ApplicationDetail;
  quality: UploadQuality;
};

export type ApplicationList = {
  items: ApplicationListItem[];
  total: number;
  limit: number;
  offset: number;
};

export type ApplicationJob = {
  id: number;
  application_id: number | null;
  application_member_id: number;
  job_type: string;
  status: string;
  message: string | null;
  created_at: string;
  updated_at: string;
};

export type BuildingAdmin = {
  id: number;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  active: boolean;
  janitor_email: string | null;
  janitor_phone: string | null;
  dropbox_area?: string | null;
  vericlock_job_guid?: string | null;
  vericlock_route_job_guid?: string | null;
};

export type UnitPhotoAdmin = {
  id: string;
  filename: string;
  url: string;
  kind?: "image" | "video";
};

export type UnitAdmin = {
  id: number;
  building_id: number;
  unit_number: string;
  civic_number: string | null;
  for_rent: boolean;
  rent: number | null;
  available_date: string | null;
  active: boolean;
  amenities?: Record<string, boolean | number | string> | null;
  photos?: UnitPhotoAdmin[];
};

function headers(init?: RequestInit): Record<string, string> {
  const isForm = typeof FormData !== "undefined" && init?.body instanceof FormData;
  const h: Record<string, string> = isForm ? {} : { "Content-Type": "application/json" };
  const token = getAdminToken();
  if (token) h.Authorization = `Bearer ${token}`;
  if (API_URL.includes("ngrok")) h["ngrok-skip-browser-warning"] = "1";
  return h;
}

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { ...headers(init), ...(init?.headers as Record<string, string>) },
    });
  } catch (error) {
    if (isAdminNetworkError(error)) throw new AdminNetworkError();
    throw error;
  }

  let body: (ApiEnvelope<T> & { detail?: string }) | null = null;
  try {
    body = (await res.json()) as ApiEnvelope<T> & { detail?: string };
  } catch {
    body = null;
  }

  if (res.status === 401) {
    const message = body?.message || "Unauthorized";
    // Expired/invalid JWT on protected routes; credential errors use specific messages.
    if (message === "Unauthorized") {
      clearAdminToken();
      if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
        window.location.href = "/admin/login";
      }
      throw new Error("Session expired");
    }
    throw new Error(message);
  }

  if (!res.ok || body?.status === "error") {
    throw new Error(body?.message || res.statusText);
  }

  if (body?.data === null || body?.data === undefined) {
    if (body?.status === "success") return null as T;
    throw new Error(body?.message || "Empty response");
  }

  return body.data;
}

async function adminPublicPost(path: string, payload: object): Promise<string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (API_URL.includes("ngrok")) h["ngrok-skip-browser-warning"] = "1";

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: h,
      body: JSON.stringify(payload),
    });
  } catch (error) {
    if (isAdminNetworkError(error)) throw new AdminNetworkError();
    throw error;
  }

  let body: ApiEnvelope<null> | null = null;
  try {
    body = (await res.json()) as ApiEnvelope<null>;
  } catch {
    body = null;
  }

  if (!res.ok || body?.status === "error") {
    throw new Error(body?.message || res.statusText);
  }

  return body?.message || "Success";
}

export function adminLogin(
  email: string,
  password: string,
  remember_me = false
) {
  return adminFetch<AdminLoginResponse>("/admin/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password, remember_me }),
  });
}

export function adminMe() {
  return adminFetch<AdminUser>("/admin/auth/me");
}

export function changeAdminPassword(current_password: string, new_password: string) {
  return adminFetch<AdminUser>("/admin/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ current_password, new_password }),
  });
}

export function requestPasswordReset(email: string) {
  return adminPublicPost("/admin/auth/forgot-password", { email });
}

export function resetPassword(token: string, new_password: string) {
  return adminPublicPost("/admin/auth/reset-password", { token, new_password });
}

export function listApplications(params?: {
  status?: string;
  building_id?: number;
  limit?: number;
  offset?: number;
}) {
  const q = new URLSearchParams();
  if (params?.status) q.set("status", params.status);
  if (params?.building_id) q.set("building_id", String(params.building_id));
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.offset) q.set("offset", String(params.offset));
  const qs = q.toString();
  return adminFetch<ApplicationList>(`/admin/applications${qs ? `?${qs}` : ""}`);
}

export function getApplication(id: number) {
  return adminFetch<ApplicationDetail>(`/admin/applications/${id}`);
}

export async function uploadAdminMemberDocument(
  applicationId: number,
  memberId: number,
  documentType: string,
  file: File
): Promise<AdminMemberUploadResult> {
  const form = new FormData();
  form.append("document_type", documentType);
  form.append("file", file, file.name || "upload");
  return adminFetch<AdminMemberUploadResult>(
    `/admin/applications/${applicationId}/members/${memberId}/uploads`,
    { method: "POST", body: form }
  );
}

export function requestAdminCreditSignature(
  applicationId: number,
  memberId: number,
  locale?: "fr" | "en"
): Promise<ApplicationDetail> {
  const params = new URLSearchParams();
  if (locale) params.set("locale", locale);
  const q = params.toString();
  return adminFetch<ApplicationDetail>(
    `/admin/applications/${applicationId}/members/${memberId}/request-credit-signature${
      q ? `?${q}` : ""
    }`,
    { method: "POST" }
  );
}

export function getApplicationJobs(id: number) {
  return adminFetch<ApplicationJob[]>(`/admin/applications/${id}/jobs`);
}

export function startCorpiqScreening(
  applicationId: number,
  memberId: number,
  opts?: { force?: boolean }
) {
  return adminFetch<ApplicationJob>(
    `/admin/applications/${applicationId}/members/${memberId}/corpiq-screening`,
    {
      method: "POST",
      body: JSON.stringify({ force: Boolean(opts?.force) }),
    }
  );
}

export function startSoquijScreening(
  applicationId: number,
  memberId: number,
  opts?: { force?: boolean }
) {
  return adminFetch<ApplicationJob>(
    `/admin/applications/${applicationId}/members/${memberId}/soquij-screening`,
    {
      method: "POST",
      body: JSON.stringify({ force: Boolean(opts?.force) }),
    }
  );
}

export function regenerateApplicationSummary(id: number) {
  return adminFetch<{ summary_pdf_available: boolean }>(
    `/admin/applications/${id}/summary/regenerate`,
    { method: "POST" }
  );
}

export type RejectionEmailDraft = {
  locale: "fr" | "en";
  subject: string;
  body: string;
  applicant_name: string;
  applicant_email: string | null;
  janitor_email: string | null;
  janitor_phone: string | null;
  cc_janitor: boolean;
  default_locale: "fr" | "en";
};

export type RejectApplicationPayload = {
  reason?: string;
  locale?: "fr" | "en";
  email_subject?: string;
  email_body?: string;
};

export function fetchRejectionEmailDraft(
  id: number,
  opts?: { locale?: "fr" | "en"; reason?: string }
) {
  const params = new URLSearchParams();
  if (opts?.locale) params.set("locale", opts.locale);
  if (opts?.reason) params.set("reason", opts.reason);
  const q = params.toString();
  return adminFetch<RejectionEmailDraft>(
    `/admin/applications/${id}/rejection-email-draft${q ? `?${q}` : ""}`
  );
}

export function fetchGuarantorOfferEmailDraft(
  id: number,
  opts?: { locale?: "fr" | "en" }
) {
  const params = new URLSearchParams();
  if (opts?.locale) params.set("locale", opts.locale);
  const q = params.toString();
  return adminFetch<RejectionEmailDraft>(
    `/admin/applications/${id}/guarantor-offer-email-draft${q ? `?${q}` : ""}`
  );
}

export function acceptApplication(id: number, acceptNote?: string | null) {
  const body =
    acceptNote && acceptNote.trim()
      ? { accept_note: acceptNote.trim() }
      : {};
  return adminFetch<ApplicationDetail>(`/admin/applications/${id}/accept`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function requestCreditCheck(
  id: number,
  checklist: JanitorReviewChecklist
) {
  return adminFetch<ApplicationDetail>(
    `/admin/applications/${id}/request-credit-check`,
    {
      method: "POST",
      body: JSON.stringify(checklist),
    }
  );
}

export function saveSoquijManualCheck(
  applicationId: number,
  memberId: number,
  checked: boolean
) {
  return adminFetch<ApplicationDetail>(
    `/admin/applications/${applicationId}/members/${memberId}/soquij-manual-result`,
    {
      method: "PATCH",
      body: JSON.stringify({ checked }),
    }
  );
}

export function confirmMemberIdentity(
  applicationId: number,
  memberId: number,
  metInPerson: boolean,
  options?: { idPhotoMatches?: boolean; selfieMatches?: boolean }
) {
  return adminFetch<ApplicationDetail>(
    `/admin/applications/${applicationId}/members/${memberId}/identity`,
    {
      method: "POST",
      body: JSON.stringify({
        met_in_person: options?.selfieMatches ? false : metInPerson,
        ...(metInPerson && !options?.selfieMatches
          ? { id_photo_matches: options?.idPhotoMatches === true }
          : {}),
        ...(options?.selfieMatches ? { selfie_matches: true } : {}),
      }),
    }
  );
}

export function rejectApplication(id: number, payload: RejectApplicationPayload) {
  return adminFetch<ApplicationDetail>(`/admin/applications/${id}/reject`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export type OfferGuarantorPayload = {
  locale?: "fr" | "en";
  email_subject?: string;
  email_body?: string;
};

export function offerGuarantor(id: number, payload?: OfferGuarantorPayload) {
  return adminFetch<ApplicationDetail>(
    `/admin/applications/${id}/offer-guarantor`,
    {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    }
  );
}

export function listBuildingsAdmin() {
  return adminFetch<BuildingAdmin[]>("/admin/buildings");
}

export function listUnitsAdmin(buildingId: number) {
  return adminFetch<UnitAdmin[]>(`/admin/buildings/${buildingId}/units`);
}

/** PATCH building settings; blank janitor_email/phone clears that field. */
export function updateBuildingAdmin(
  buildingId: number,
  data: Partial<
    Pick<
      BuildingAdmin,
      | "janitor_email"
      | "janitor_phone"
      | "dropbox_area"
      | "vericlock_job_guid"
      | "vericlock_route_job_guid"
    >
  >
) {
  return adminFetch<BuildingAdmin>(`/admin/buildings/${buildingId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function updateUnitAdmin(
  unitId: number,
  data: Partial<Pick<UnitAdmin, "for_rent" | "rent" | "available_date" | "active">>
) {
  return adminFetch<UnitAdmin>(`/admin/units/${unitId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function uploadUnitPhoto(unitId: number, file: File) {
  const form = new FormData();
  form.append("file", file);
  return adminFetch<UnitAdmin>(`/admin/units/${unitId}/photos`, {
    method: "POST",
    body: form,
  });
}

export function deleteUnitPhoto(unitId: number, photoId: string) {
  return adminFetch<UnitAdmin>(`/admin/units/${unitId}/photos/${photoId}`, {
    method: "DELETE",
  });
}

export function reorderUnitPhotos(unitId: number, photoIds: string[]) {
  return adminFetch<UnitAdmin>(`/admin/units/${unitId}/photos`, {
    method: "PATCH",
    body: JSON.stringify({ photo_ids: photoIds }),
  });
}

export function listAdminUsers() {
  return adminFetch<AdminUser[]>("/admin/users");
}

export function createAdminUser(data: {
  email: string;
  password: string;
  display_name?: string | null;
  is_super_admin?: boolean;
  maintenance_role?: string | null;
  janitor_building_ids?: number[] | null;
  extra_maintenance_roles?: string[] | null;
  login_emails?: string[] | null;
} & AgentProfileInput) {
  return adminFetch<AdminUser>("/admin/users", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateAdminUser(
  id: number,
  data: Partial<{
    active: boolean;
    password: string;
    display_name: string | null;
    is_super_admin: boolean;
    maintenance_role: string | null;
    janitor_building_ids: number[] | null;
    extra_maintenance_roles: string[] | null;
    login_emails: string[] | null;
  }> &
    AgentProfileInput
) {
  return adminFetch<AdminUser>(`/admin/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteAdminUser(id: number) {
  return adminFetch<{ id: number }>(`/admin/users/${id}`, {
    method: "DELETE",
  });
}

export function listAdminUserRoleChanges(id: number) {
  return adminFetch<AdminUserRoleChange[]>(`/admin/users/${id}/role-changes`);
}

export type MaintenanceAttachment = {
  id: number;
  kind: string;
  original_filename: string;
  content_type: string;
  byte_size: number;
  uploaded_at: string;
};

export type MaintenanceTicket = {
  id: number;
  building_id: number;
  building_name: string | null;
  unit_id: number | null;
  unit_number: string | null;
  location_kind: string;
  location_label: string | null;
  /** Set when typed under "Other": waiting for approval, saved, or kept on this ticket only. */
  location_status?: "pending" | "saved" | "not_saved" | null;
  category: string;
  urgent: boolean;
  title: string;
  description: string;
  status: string;
  owner_decision: string | null;
  status_reason: string | null;
  opened_by_id: number;
  opened_by_email: string | null;
  estimated_completion_at: string | null;
  assigned_worker_id: number | null;
  assigned_worker_email?: string | null;
  assigned_worker_display_name?: string | null;
  visit_window_start?: string | null;
  visit_window_end?: string | null;
  visit_vacant?: boolean;
  visit_notify_email?: string | null;
  visit_notify_phone?: string | null;
  visit_proposed_at?: string | null;
  tenant_notice_sent_at?: string | null;
  tenant_reply?: string | null;
  tenant_replied_at?: string | null;
  clock_state?: "clocked_in" | "clocked_out";
  clock_started_at?: string | null;
  created_at: string;
  updated_at: string;
  attachments: MaintenanceAttachment[];
  is_contest_test?: boolean;
};

export type ProposeVisitInput = {
  window_start: string;
  window_end: string;
  vacant: boolean;
  notify_email?: string | null;
  notify_phone?: string | null;
  locale?: "fr" | "en";
};

export type MaintenanceTicketCreateInput = {
  building_id: number;
  unit_id?: number | null;
  location_kind: "unit" | "common_area";
  location_label?: string | null;
  location_other?: boolean;
  category: string;
  urgent?: boolean;
  title: string;
  description: string;
};

function maintenanceUploadHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const token = getAdminToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (API_URL.includes("ngrok")) headers["ngrok-skip-browser-warning"] = "1";
  return headers;
}

export function listMaintenanceTickets(params?: {
  building_id?: number;
  status?: string;
  limit?: number;
  offset?: number;
}) {
  const q = new URLSearchParams();
  if (params?.building_id != null) q.set("building_id", String(params.building_id));
  if (params?.status) q.set("status", params.status);
  if (params?.limit != null) q.set("limit", String(params.limit));
  if (params?.offset != null) q.set("offset", String(params.offset));
  const qs = q.toString();
  return adminFetch<MaintenanceTicket[]>(
    `/maintenance/tickets${qs ? `?${qs}` : ""}`
  );
}

export function getMaintenanceTicket(ticketId: number) {
  return adminFetch<MaintenanceTicket>(`/maintenance/tickets/${ticketId}`);
}

export type UnitTenantContact = {
  unit_id: number;
  building_id: number;
  building_name?: string | null;
  unit_number?: string | null;
  tenant_name?: string | null;
  is_vacant: boolean;
  phones: string[];
  emails: string[];
  synced_at?: string | null;
  source?: string | null;
};

export type TenantDirectoryBuilding = Pick<BuildingAdmin, "id" | "name"> & {
  is_house: boolean;
};

export type TenantDirectoryItem = UnitTenantContact & { id: number };

/** Fire safety (Steve Dec 2026): certificates + fire marshal notices per building. */
export type FireSafetyDocType = "certificat" | "avis";

export type FireSafetyDocument = {
  path: string;
  year: number;
  doc_type: FireSafetyDocType;
  due_date: string | null;
  uploaded_at: string;
  filename: string;
  size: number | null;
};

export function listFireSafetyBuildings() {
  return adminFetch<TenantDirectoryBuilding[]>("/admin/fire-safety/buildings");
}

export function listFireSafetyDocuments(buildingId: number) {
  return adminFetch<FireSafetyDocument[]>(
    `/admin/fire-safety/buildings/${buildingId}/documents`
  );
}

export function uploadFireSafetyDocument(
  buildingId: number,
  data: { docType: FireSafetyDocType; year: number; dueDate?: string | null; file: File }
) {
  const form = new FormData();
  form.append("doc_type", data.docType);
  form.append("year", String(data.year));
  if (data.dueDate) form.append("due_date", data.dueDate);
  form.append("file", data.file, data.file.name || "document");
  return adminFetch<FireSafetyDocument>(
    `/admin/fire-safety/buildings/${buildingId}/documents`,
    { method: "POST", body: form }
  );
}

export function getMaintenanceTicketTenantContact(ticketId: number) {
  return adminFetch<UnitTenantContact>(
    `/maintenance/tickets/${ticketId}/tenant-contact`
  );
}

export function listTenantDirectoryBuildings() {
  return adminFetch<TenantDirectoryBuilding[]>("/admin/tenants/buildings");
}

export function listTenantDirectoryItems(buildingId?: number | null, query = "") {
  const params = new URLSearchParams();
  if (buildingId !== undefined && buildingId !== null) {
    params.set("building_id", String(buildingId));
  }
  const cleanedQuery = query.trim();
  if (cleanedQuery) params.set("q", cleanedQuery);
  return adminFetch<TenantDirectoryItem[]>(`/admin/tenants?${params.toString()}`);
}

export type MaintenanceTicketDraftInput = {
  building_id: number;
  unit_id?: number | null;
  location_kind: "unit" | "common_area";
  location_label?: string | null;
  location_other?: boolean;
};

export type MaintenanceTicketSubmitInput = {
  category: string;
  urgent?: boolean;
  title: string;
  description: string;
};

export type MaintenanceLocation = { id: number; label: string };

export type MaintenanceLocationAdmin = MaintenanceLocation & {
  building_id: number;
  building_name: string;
  status: "pending" | "saved";
  proposed_by_email: string | null;
  ticket_count: number;
  latest_ticket_id: number | null;
  created_at: string;
  decided_at: string | null;
  vericlock_added_at: string | null;
};

export type MaintenanceLocationDecision =
  | { action: "save"; label: string }
  | { action: "use_existing"; existing_location_id: number }
  | { action: "use_existing"; existing_unit_id: number }
  | { action: "dont_save" };

/** Approved extra locations shown in the ticket form's dropdown. */
export function listMaintenanceLocations(buildingId: number) {
  return adminFetch<MaintenanceLocation[]>(
    `/maintenance/inventory/buildings/${buildingId}/locations`
  );
}

export function listMaintenanceLocationsAdmin() {
  return adminFetch<MaintenanceLocationAdmin[]>("/admin/maintenance/locations");
}

export function decideMaintenanceLocation(id: number, body: MaintenanceLocationDecision) {
  return adminFetch<MaintenanceLocationAdmin>(`/admin/maintenance/locations/${id}/decision`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function setMaintenanceLocationVericlock(id: number, added: boolean) {
  return adminFetch<MaintenanceLocationAdmin>(`/admin/maintenance/locations/${id}/vericlock`, {
    method: "PUT",
    body: JSON.stringify({ added }),
  });
}

export function createMaintenanceDraft(body: MaintenanceTicketDraftInput) {
  return adminFetch<MaintenanceTicket>("/maintenance/tickets/draft", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function submitMaintenanceTicket(ticketId: number, body: MaintenanceTicketSubmitInput) {
  return adminFetch<MaintenanceTicket>(`/maintenance/tickets/${ticketId}/submit`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function deleteMaintenanceDraft(ticketId: number) {
  return adminFetch<null>(`/maintenance/tickets/${ticketId}`, {
    method: "DELETE",
  });
}

export function createMaintenanceTicket(body: MaintenanceTicketCreateInput) {
  return adminFetch<MaintenanceTicket>("/maintenance/tickets", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function uploadMaintenanceTicketAttachment(
  ticketId: number,
  file: File,
  kind: "issue" | "completion" = "issue"
): Promise<MaintenanceTicket> {
  const form = new FormData();
  form.append("file", file);
  const q = kind === "issue" ? "" : `?kind=${encodeURIComponent(kind)}`;
  let res: Response;
  try {
    res = await fetch(`${API_URL}/maintenance/tickets/${ticketId}/attachments${q}`, {
      method: "POST",
      headers: maintenanceUploadHeaders(),
      body: form,
    });
  } catch (error) {
    if (isAdminNetworkError(error)) throw new AdminNetworkError();
    throw error;
  }

  let body: ApiEnvelope<MaintenanceTicket> | null = null;
  try {
    body = (await res.json()) as ApiEnvelope<MaintenanceTicket>;
  } catch {
    body = null;
  }

  if (res.status === 401) {
    clearAdminToken();
    if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
      window.location.href = "/admin/login";
    }
    throw new Error("Session expired");
  }

  if (!res.ok) {
    const detail =
      body && typeof body === "object" && "detail" in body
        ? (body as { detail?: string | { msg?: string }[] }).detail
        : undefined;
    let message = body?.message || res.statusText;
    if (typeof detail === "string") message = detail;
    else if (Array.isArray(detail) && detail[0]?.msg) message = detail[0].msg;
    throw new Error(message);
  }
  if (!body?.data) throw new Error(body?.message || "Upload failed");
  return body.data;
}

export function postMaintenanceOwnerDecision(
  ticketId: number,
  data: { decision: "approve" | "decline" | "hold"; reason?: string | null }
) {
  return adminFetch<MaintenanceTicket>(
    `/admin/maintenance/tickets/${ticketId}/owner-decision`,
    {
      method: "POST",
      body: JSON.stringify(data),
    }
  );
}

export type MaintenanceWorker = { id: number; email: string; display_name: string | null };

export type MaintenanceBillReceipt = {
  id: number;
  ticket_id: number;
  ticket_title: string;
  building_id: number;
  building_name: string;
  location: string;
  worker_id: number | null;
  worker_name: string | null;
  worker_email: string | null;
  amount: number;
  currency: string;
  vendor: string | null;
  receipt_date: string | null;
  uploaded_at: string;
  filename: string;
  content_type: string;
  byte_size: number;
  sheet_synced_at: string | null;
  reviewed_at: string | null;
  reviewed_by_id: number | null;
  is_contest_test?: boolean;
};

export type MaintenanceBillReceiptPage = {
  items: MaintenanceBillReceipt[];
  total: number;
  limit: number;
  offset: number;
};

export function listMaintenanceBills(params?: {
  worker_id?: number;
  building_id?: number;
  reviewed?: boolean;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}) {
  const query = new URLSearchParams();
  if (params?.worker_id != null) query.set("worker_id", String(params.worker_id));
  if (params?.building_id != null) query.set("building_id", String(params.building_id));
  if (params?.reviewed != null) query.set("reviewed", String(params.reviewed));
  if (params?.date_from) query.set("date_from", params.date_from);
  if (params?.date_to) query.set("date_to", params.date_to);
  if (params?.limit != null) query.set("limit", String(params.limit));
  if (params?.offset != null) query.set("offset", String(params.offset));
  const suffix = query.toString();
  return adminFetch<MaintenanceBillReceiptPage>(
    `/admin/maintenance/bills${suffix ? `?${suffix}` : ""}`
  );
}

export function setMaintenanceBillReviewed(attachmentId: number, reviewed: boolean) {
  return adminFetch<MaintenanceBillReceipt>(
    `/admin/maintenance/bills/${attachmentId}/review`,
    { method: "PATCH", body: JSON.stringify({ reviewed }) }
  );
}

export type AdminStaffBillLine = {
  id: number;
  building_key: string;
  amount: number;
};

export type AdminStaffBillTransfer = {
  id: number;
  transfer_date: string | null;
  amount: number;
  description: string | null;
};

export type AdminStaffBillPerson = {
  user_id: number;
  display_name: string | null;
  email: string;
  maintenance_role: string | null;
  sheet_url: string | null;
  sync_result: string | null;
  sync_error: string | null;
  unassigned_tabs: string[];
  last_run_at: string | null;
  last_synced_at: string | null;
  bill_count: number;
  transfer_count: number;
  totals: { bills: number; transfers: number };
};

export type AdminStaffBillsList = {
  month: string;
  available_months: string[];
  people: AdminStaffBillPerson[];
};

export type AdminStaffBillDetail = AdminStaffBillPerson & {
  month: string;
  bills: AdminStaffBillLine[];
  transfers: AdminStaffBillTransfer[];
};

export type AdminStaffBillSheetLink = {
  sheet_url: string;
  sheet_title: string;
};

export function listAdminStaffBills(month?: string) {
  const query = month ? `?month=${encodeURIComponent(month)}` : "";
  return adminFetch<AdminStaffBillsList>(`/admin/staff-bills${query}`);
}

export function getAdminStaffBill(userId: number, month: string) {
  return adminFetch<AdminStaffBillDetail>(
    `/admin/staff-bills/${userId}?month=${encodeURIComponent(month)}`
  );
}

export function linkAdminStaffBillSheet(userId: number, spreadsheetUrl: string) {
  return adminFetch<AdminStaffBillSheetLink>(`/admin/staff-bills/${userId}/sheet`, {
    method: "PUT",
    body: JSON.stringify({ spreadsheet_url: spreadsheetUrl }),
  });
}

export function listMaintenanceWorkers() {
  return adminFetch<MaintenanceWorker[]>("/maintenance/workers");
}

export function acknowledgeMaintenanceTicket(
  ticketId: number,
  estimatedCompletionAt: string
) {
  return adminFetch<MaintenanceTicket>(`/maintenance/tickets/${ticketId}/acknowledge`, {
    method: "POST",
    body: JSON.stringify({ estimated_completion_at: estimatedCompletionAt }),
  });
}

export function assignMaintenanceWorker(ticketId: number, workerId: number) {
  return adminFetch<MaintenanceTicket>(`/maintenance/tickets/${ticketId}/assign`, {
    method: "POST",
    body: JSON.stringify({ worker_id: workerId }),
  });
}

export function proposeMaintenanceVisit(ticketId: number, body: ProposeVisitInput) {
  return adminFetch<MaintenanceTicket>(`/maintenance/tickets/${ticketId}/propose-visit`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export type ClockPunchInput = {
  latitude: number;
  longitude: number;
  accuracy_m?: number | null;
  report?: string | null;
  idempotency_key?: string | null;
};

/** Browser geolocation for Phase E punches (required by API). */
export function getBrowserPunchGps(): Promise<ClockPunchInput> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Geolocation unavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy_m: pos.coords.accuracy ?? null,
        });
      },
      (err) => reject(new Error(err.message || "Location required")),
      { enableHighAccuracy: true, timeout: 15_000 }
    );
  });
}

export function startMaintenanceJob(ticketId: number, body: ClockPunchInput) {
  return adminFetch<MaintenanceTicket>(`/maintenance/tickets/${ticketId}/start`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function stopMaintenanceJob(ticketId: number, body: ClockPunchInput) {
  return adminFetch<MaintenanceTicket>(`/maintenance/tickets/${ticketId}/stop`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function resumeMaintenanceJob(ticketId: number, body: ClockPunchInput) {
  return adminFetch<MaintenanceTicket>(`/maintenance/tickets/${ticketId}/resume`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function completeMaintenanceJob(ticketId: number, body: ClockPunchInput) {
  return adminFetch<MaintenanceTicket>(`/maintenance/tickets/${ticketId}/complete`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function approveMaintenanceClose(ticketId: number) {
  return adminFetch<MaintenanceTicket>(`/maintenance/tickets/${ticketId}/approve-close`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export type AdminNotification = {
  id: number;
  kind: string;
  entity_type: string;
  entity_id: number;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

export type AdminNotificationList = {
  items: AdminNotification[];
  unread_count: number;
};

export function listAdminNotifications(params?: { unread_only?: boolean; limit?: number }) {
  const q = new URLSearchParams();
  if (params?.unread_only) q.set("unread_only", "true");
  if (params?.limit != null) q.set("limit", String(params.limit));
  const qs = q.toString();
  return adminFetch<AdminNotificationList>(`/admin/notifications${qs ? `?${qs}` : ""}`);
}

export function markAdminNotificationRead(id: number) {
  return adminFetch<AdminNotification>(`/admin/notifications/${id}/read`, {
    method: "PATCH",
  });
}

export function markAllAdminNotificationsRead() {
  return adminFetch<number>("/admin/notifications/read-all", { method: "POST" });
}

export type MaintenanceNotifySettings = { emails: string[]; source: string };

export function getMaintenanceNotifySettings() {
  return adminFetch<MaintenanceNotifySettings>("/admin/maintenance/notify-settings");
}

export function putMaintenanceNotifySettings(emails: string[]) {
  return adminFetch<MaintenanceNotifySettings>("/admin/maintenance/notify-settings", {
    method: "PUT",
    body: JSON.stringify({ emails }),
  });
}

export type ParkingRentalAdmin = {
  id: number;
  status: "awaiting_signature" | "awaiting_payment" | "active" | "refund_due" | "ended" | "cancelled" | "refunded";
  spot_number: number | null;
  renter_name: string;
  renter_email: string;
  renter_phone: string;
  renter2_name: string | null;
  renter2_email: string | null;
  renter2_phone: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_year: number | null;
  vehicle_color: string | null;
  licence_plate: string | null;
  monthly_rent: number;
  start_date: string | null;
  end_date: string | null;
  permit_given_at: string | null;
  permit_returned_at: string | null;
  files: string[];
};

export type ParkingLotAdmin = {
  id: number;
  name: string;
  address: string;
  payment_email: string;
  rent_full_year: number;
  rent_short_term: number;
  active: boolean;
  can_manage_money: boolean;
  photos: { id: string; url: string }[];
  spots: {
    number: number;
    state: "free" | "rented" | "rented_outside_app";
    renter_name: string | null;
  }[];
  rentals: ParkingRentalAdmin[];
  payments_to_check: {
    id: number;
    sender_name: string | null;
    sender_email: string | null;
    amount: number | null;
    received_at: string;
  }[];
  last_snow_notice_at: string | null;
};

export function listParkingAdmin() {
  return adminFetch<ParkingLotAdmin[]>("/admin/parking");
}

export function parkingMenuAccess() {
  return adminFetch<{ visible: boolean }>("/admin/parking/access");
}

export function updateParkingLot(
  lotId: number,
  data: { rent_full_year?: number; rent_short_term?: number }
) {
  return adminFetch<ParkingLotAdmin>(`/admin/parking/lots/${lotId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function uploadParkingPhoto(lotId: number, file: File) {
  const form = new FormData();
  form.append("file", file);
  return adminFetch<ParkingLotAdmin>(`/admin/parking/lots/${lotId}/photos`, {
    method: "POST",
    body: form,
  });
}

export function deleteParkingPhoto(lotId: number, photoId: string) {
  return adminFetch<ParkingLotAdmin>(`/admin/parking/lots/${lotId}/photos/${photoId}`, {
    method: "DELETE",
  });
}

export function addExistingParkingRenter(
  lotId: number,
  data: {
    spot_number: number;
    renter_name: string;
    renter_email: string;
    renter_phone: string;
    licence_plate: string | null;
    monthly_rent: number;
    language: "fr" | "en";
  }
) {
  return adminFetch<ParkingLotAdmin>(`/admin/parking/lots/${lotId}/existing-renters`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function releaseParkingSpot(lotId: number, spot: number) {
  return adminFetch<ParkingLotAdmin>(`/admin/parking/lots/${lotId}/spots/${spot}/release`, {
    method: "POST",
  });
}

export function sendParkingSnowNotice(lotId: number) {
  return adminFetch<ParkingLotAdmin>(`/admin/parking/lots/${lotId}/snow-notice`, {
    method: "POST",
  });
}

export function updateParkingRental(
  rentalId: number,
  data: { monthly_rent?: number; permit_given?: boolean; permit_returned?: boolean }
) {
  return adminFetch<ParkingRentalAdmin>(`/admin/parking/rentals/${rentalId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function parkingRentalAction(
  rentalId: number,
  action: "resend-lease" | "confirm-payment" | "close"
) {
  return adminFetch<ParkingRentalAdmin>(`/admin/parking/rentals/${rentalId}/${action}`, {
    method: "POST",
  });
}

export function resolveParkingPayment(paymentId: number) {
  return adminFetch<ParkingLotAdmin>(`/admin/parking/payments/${paymentId}/resolve`, {
    method: "POST",
  });
}

export function getParkingFileUrl(rentalId: number, kind: string) {
  return adminFetch<{ url: string }>(`/admin/parking/rentals/${rentalId}/files/${kind}`);
}

export type UnitStatus = "vacant" | "occupied";

export type AgentUnitStatus = {
  unit_id: number;
  building_id: number;
  building_name: string;
  unit_number: string;
  rent: number | null;
  status: UnitStatus;
  overridden: boolean;
  key_instructions: string | null;
};

export type UnitStatusOverrideReason =
  | "tenant_left_early"
  | "new_tenant_moved_in"
  | "report_error"
  | "other";

export function listAgentUnitStatus() {
  return adminFetch<AgentUnitStatus[]>("/admin/agent/unit-status");
}

export function listAgentVisits() {
  return adminFetch<AgentVisit[]>("/admin/agent/visits");
}

/** Open 15-minute starts: for a new request on a unit, or for a declined visit. */
export function listAgentVisitSlots(target: { unitId: number } | { visitId: number }) {
  return adminFetch<string[]>(
    "unitId" in target
      ? `/admin/agent/units/${target.unitId}/visit-slots`
      : `/admin/agent/visits/${target.visitId}/slots`
  );
}

export function submitAgentVisitSlot(
  target: { unitId: number } | { visitId: number },
  startsAt: string
) {
  return adminFetch<AgentVisit>(
    "unitId" in target
      ? `/admin/agent/units/${target.unitId}/visits`
      : `/admin/agent/visits/${target.visitId}/pick`,
    { method: "POST", body: JSON.stringify({ starts_at: startsAt }) }
  );
}

export function viewAgentVisitKeys(visitId: number) {
  return adminFetch<{ key_instructions: string | null }>(`/admin/agent/visits/${visitId}/keys`, {
    method: "POST",
  });
}

export function answerAgentKeysCheck(visitId: number, returned: boolean, note: string) {
  return adminFetch<AgentVisit>(`/admin/agent/visits/${visitId}/keys-check`, {
    method: "POST",
    body: JSON.stringify({ returned, note }),
  });
}

export function cancelAgentVisit(visitId: number) {
  return adminFetch<AgentVisit>(`/admin/agent/visits/${visitId}/cancel`, { method: "POST" });
}

export function setUnitStatusOverride(
  unitId: number,
  body: {
    status: UnitStatus;
    reason: UnitStatusOverrideReason;
    confirm_left_and_returned_keys: boolean;
  },
) {
  return adminFetch<AgentUnitStatus>(`/admin/units/${unitId}/status`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function clearUnitStatusOverride(unitId: number) {
  return adminFetch<null>(`/admin/units/${unitId}/status`, { method: "DELETE" });
}

export function getBuildingKeyInstructions(buildingId: number) {
  return adminFetch<{ key_instructions: string | null }>(
    `/admin/buildings/${buildingId}/key-instructions`
  );
}

export function setBuildingKeyInstructions(buildingId: number, keyInstructions: string | null) {
  return adminFetch<null>(`/admin/buildings/${buildingId}/key-instructions`, {
    method: "PUT",
    body: JSON.stringify({ key_instructions: keyInstructions }),
  });
}
