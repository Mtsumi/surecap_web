import type { AdminUser } from "./adminApi";
import type { Locale } from "./i18n";

export const MAINTENANCE_CATEGORIES = [
  "water_leak",
  "plumbing",
  "heating",
  "electrical",
  "carpentry",
  "mold_humidity",
  "other",
] as const;

export const MAINTENANCE_STATUSES = [
  "pending_owner",
  "declined",
  "open",
  "acknowledged",
  "assigned",
  "awaiting_tenant",
  "waiting",
  "scheduled",
  "in_progress",
  "pending_manager_close",
  "closed",
] as const;

/** Roles shown in Team UI (legacy janitor is migrated server-side to PA). */
export const MAINTENANCE_ROLES = [
  "staff",
  "property_administrator",
  "assistant_property_manager",
  "maintenance_manager",
  "worker",
] as const;

export type MaintenanceCategory = (typeof MAINTENANCE_CATEGORIES)[number];
export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];
export type MaintenanceRole = (typeof MAINTENANCE_ROLES)[number];

/** Select UI: plumbing-related codes share one optgroup; other categories stand alone. */
export const MAINTENANCE_CATEGORY_GROUPS: {
  groupKey: "maintenanceCategoryPlumbingGroup" | "maintenanceCategoryOtherGroup";
  categories: MaintenanceCategory[];
}[] = [
  { groupKey: "maintenanceCategoryPlumbingGroup", categories: ["water_leak", "plumbing"] },
  {
    groupKey: "maintenanceCategoryOtherGroup",
    categories: ["heating", "electrical", "carpentry", "mold_humidity", "other"],
  },
];

export const DEFAULT_MAINTENANCE_CATEGORY: MaintenanceCategory = "plumbing";

type RoleHolder = Pick<AdminUser, "maintenance_role"> & {
  extra_maintenance_roles?: string[] | null;
};

const BUILDING_ROLES = new Set(["property_administrator", "janitor"]);
const APPLICATION_ROLES = new Set([
  "assistant_property_manager",
  "property_administrator",
  "janitor",
]);

/**
 * All of a person's roles (#323): main role first, then extra roles.
 * Permissions are the union — a page is allowed if ANY role allows it.
 */
export function userRoles(user: RoleHolder | null | undefined): string[] {
  if (!user) return [];
  const out: string[] = [];
  for (const raw of [user.maintenance_role, ...(user.extra_maintenance_roles ?? [])]) {
    const role = (raw ?? "").trim().toLowerCase();
    const normalized = role === "janitor" ? "property_administrator" : role;
    if (normalized && !out.includes(normalized)) out.push(normalized);
  }
  return out;
}

export function hasAnyRole(user: RoleHolder | null | undefined, roles: string[]): boolean {
  return userRoles(user).some((r) => roles.includes(r));
}

/** Outside rental agents: no staff pages (the API refuses them too). */
export function isRentalAgent(user: RoleHolder | null | undefined): boolean {
  return userRoles(user).includes("rental_agent");
}

export function canAccessMaintenance(user: AdminUser | null | undefined): boolean {
  if (!user?.active) return false;
  if (user.is_super_admin) return true;
  if (isRentalAgent(user)) return false;
  return userRoles(user).length > 0;
}

/** Keep the Tenants navigation aligned with the API's role gate. */
export function canAccessTenantDirectory(
  user: AdminUser | null | undefined
): boolean {
  if (!user?.active) return false;
  const roles = userRoles(user);
  if (user.is_super_admin || roles.length === 0) return true;
  if (isRentalAgent(user)) return false;
  return hasAnyRole(user, [
    "assistant_property_manager",
    "maintenance_manager",
    "property_administrator",
  ]);
}

/**
 * Buildings page (Steve Dec 2026): super admin / classic admin (sees the full nav),
 * plus assistant property managers. Building administrators, maintenance managers,
 * staff and workers do not get it.
 */
export function canAccessBuildings(user: AdminUser | null | undefined): boolean {
  if (!user?.active) return false;
  if (user.is_super_admin) return true;
  const roles = userRoles(user);
  if (roles.length === 0) return true;
  return roles.includes("assistant_property_manager");
}

/**
 * My buildings home — matches API ``can_access_staff_buildings``:
 * janitors (own buildings), APM, MM, classic admin, and super admin.
 */
export function canAccessStaffBuildings(
  user: AdminUser | null | undefined
): boolean {
  if (!user?.active) return false;
  if (user.is_super_admin) return true;
  const roles = userRoles(user);
  if (roles.length === 0) return true;
  return hasAnyRole(user, [
    "property_administrator",
    "assistant_property_manager",
    "maintenance_manager",
  ]);
}

/** Search on My buildings when the person can see more than their own houses. */
export function staffBuildingsShowSearch(
  user: AdminUser | null | undefined
): boolean {
  if (!canAccessStaffBuildings(user) || !user) return false;
  if (user.is_super_admin) return true;
  const roles = userRoles(user);
  if (roles.length === 0) return true;
  return roles.some((role) => role !== "property_administrator");
}

/** Nested Buildings manage screens: super admin and classic admin. */
export function canManageBuildings(user: AdminUser | null | undefined): boolean {
  if (!user?.active) return false;
  if (user.is_super_admin) return true;
  return userRoles(user).length === 0;
}

/**
 * Buildings › Fire safety (Steve Dec 2026): same people as Tenants —
 * property managers, APM, maintenance manager, and building administrators
 * (their own buildings only; the API enforces the building scope).
 */
export function canAccessFireSafety(user: AdminUser | null | undefined): boolean {
  return canAccessTenantDirectory(user);
}

/**
 * Applications console (Steve Nov 2026):
 * APM + PA (building-scoped) + classic/super admin — not staff / MM / worker.
 * With several roles, any APM/PA role grants access.
 */
export function canAccessApplications(user: AdminUser | null | undefined): boolean {
  if (!user?.active) return false;
  if (user.is_super_admin) return true;
  const roles = userRoles(user);
  if (roles.length === 0) return true;
  return roles.some((r) => APPLICATION_ROLES.has(r));
}

/** Office roles always see Parking. Janitors only when assigned Duff, Linton, or Dupuis. */
export function isOfficeParkingRole(user: AdminUser | null | undefined): boolean {
  if (!user?.active) return false;
  if (user.is_super_admin) return true;
  const roles = userRoles(user);
  if (roles.length === 0) return true;
  return roles.includes("assistant_property_manager");
}

export function canAccessParking(
  user: AdminUser | null | undefined,
  menuVisible?: boolean | null
): boolean {
  if (!canAccessApplications(user)) return false;
  if (isOfficeParkingRole(user)) return true;
  return menuVisible === true;
}

/** Post-login / index landing — never send staff/MM/worker to Applications. */
export function adminHomePath(user: AdminUser | null | undefined): string {
  if (!user?.active) return "/admin/login";
  if (user.must_change_password) return "/admin/account?required=1";
  if (user.is_super_admin || canAccessApplications(user)) return "/admin/dashboard";
  if (canAccessMaintenance(user)) return "/admin/maintenance";
  return "/admin/account";
}

/** Staff / MM / worker — maintenance (+ account) only. */
export function isMaintenanceOnlyUser(user: AdminUser | null | undefined): boolean {
  if (!user?.active) return false;
  if (user.is_super_admin) return false;
  if (userRoles(user).length === 0) return false;
  return !canAccessApplications(user);
}

/**
 * PA / APM with applications: Applications + Maintenance + Account
 * (not Buildings / Listings / Team).
 */
export function isApplicationsPlusMaintenanceNav(
  user: AdminUser | null | undefined
): boolean {
  if (!user?.active || user.is_super_admin) return false;
  return userRoles(user).some((r) => APPLICATION_ROLES.has(r));
}

/** Super admins, classic admins, APMs, and janitors can open scheduling. */
export function canAccessRenewalVisits(
  user: AdminUser | null | undefined
): boolean {
  if (!user?.active) return false;
  if (user.is_super_admin) return true;
  const roles = userRoles(user);
  if (roles.length === 0) return true;
  return (
    roles.includes("property_administrator") ||
    roles.includes("assistant_property_manager")
  );
}

const SCHEDULING_ROLES = [
  "property_administrator",
  "assistant_property_manager",
  "maintenance_manager",
  "worker",
];

/** Everyone who books or works visits can open Scheduling. */
export function canAccessScheduling(
  user: AdminUser | null | undefined
): boolean {
  if (!user?.active) return false;
  if (isRentalAgent(user)) return false;
  if (user.is_super_admin) return true;
  const roles = userRoles(user);
  if (roles.length === 0) return true;
  return hasAnyRole(user, SCHEDULING_ROLES);
}

/** Super admin, classic admin, APM, and MM can pick any calendar. */
export function canPickJanitorAvailability(
  user: AdminUser | null | undefined
): boolean {
  if (!user?.active) return false;
  if (user.is_super_admin) return true;
  const roles = userRoles(user);
  if (roles.length === 0) return true;
  return hasAnyRole(user, [
    "assistant_property_manager",
    "maintenance_manager",
  ]);
}

/** Super admins can edit anyone. Everyone else can edit their own hours. */
export function canEditJanitorAvailability(
  user: AdminUser | null | undefined
): boolean {
  return canAccessScheduling(user);
}

export function canEditSchedulingPerson(
  user: AdminUser | null | undefined,
  personId: number | null | undefined
): boolean {
  if (!canAccessScheduling(user) || !user) return false;
  if (user.is_super_admin) return true;
  return personId == null || personId === user.id;
}

export function isSchedulingPath(pathname: string): boolean {
  return pathname.startsWith("/admin/scheduling");
}

export function isRenewalVisitsPath(pathname: string): boolean {
  return (
    isSchedulingPath(pathname) ||
    pathname.startsWith("/admin/renewals/availability") ||
    pathname.startsWith("/admin/renewals/hours") ||
    pathname.startsWith("/admin/renewals/invites")
  );
}

/** ``null`` = unrestricted; otherwise PA building ids for Applications filters. */
export function applicationsBuildingScope(
  user: AdminUser | null | undefined
): number[] | null {
  if (!user || user.is_super_admin) return null;
  const roles = userRoles(user);
  if (roles.includes("assistant_property_manager")) return null;
  if (roles.includes("property_administrator")) {
    return user.janitor_building_ids ?? [];
  }
  return null;
}

/** Building-limited only when EVERY role is a building role (union of roles). */
export function buildingsForMaintenanceUser<T extends { id: number }>(
  user: AdminUser | null | undefined,
  buildings: T[]
): T[] {
  const roles = userRoles(user);
  const scoped = roles.length > 0 && roles.every((r) => BUILDING_ROLES.has(r));
  if (!user || user.is_super_admin || !scoped) {
    return buildings;
  }
  const allowed = new Set(user.janitor_building_ids ?? []);
  return buildings.filter((b) => allowed.has(b.id));
}

export function buildingsForApplicationsUser<T extends { id: number }>(
  user: AdminUser | null | undefined,
  buildings: T[]
): T[] {
  const scope = applicationsBuildingScope(user);
  if (scope == null) return buildings;
  const allowed = new Set(scope);
  return buildings.filter((b) => allowed.has(b.id));
}

const STATUS_LABEL_FR: Record<string, string> = {
  draft: "Brouillon",
  pending_owner: "Approbation requise",
  declined: "Refusé",
  open: "Ouvert",
  acknowledged: "Accusé réception",
  assigned: "Assigné",
  awaiting_tenant: "En attente locataire",
  waiting: "En attente prochaine visite",
  scheduled: "Planifié",
  in_progress: "En cours",
  pending_manager_close: "En attente de revue",
  closed: "Terminé",
};

const STATUS_LABEL_EN: Record<string, string> = {
  draft: "Draft",
  pending_owner: "Awaiting approval",
  declined: "Declined",
  open: "Open",
  acknowledged: "Acknowledged",
  assigned: "Assigned",
  awaiting_tenant: "Awaiting tenant",
  waiting: "Waiting for next visit",
  scheduled: "Scheduled",
  in_progress: "In progress",
  pending_manager_close: "Awaiting review",
  closed: "Closed",
};

const CATEGORY_LABEL_FR: Record<string, string> = {
  water_leak: "Fuite d'eau",
  plumbing: "Plomberie",
  heating: "Chauffage",
  electrical: "Électricité",
  carpentry: "Menuiserie",
  mold_humidity: "Moisissure / humidité",
  other: "Autre",
};

const CATEGORY_LABEL_EN: Record<string, string> = {
  water_leak: "Water leak",
  plumbing: "Plumbing",
  heating: "Heating",
  electrical: "Electrical",
  carpentry: "Carpentry",
  mold_humidity: "Mold / humidity",
  other: "Other",
};

const ROLE_LABEL_FR: Record<string, string> = {
  staff: "Personnel (sans billets)",
  property_administrator: "Administrateur de propriété",
  assistant_property_manager: "Adjoint à la gestion",
  janitor: "Administrateur de propriété",
  maintenance_manager: "Gestionnaire entretien",
  worker: "Technicien",
  rental_agent: "Agent de location",
};

const ROLE_LABEL_EN: Record<string, string> = {
  staff: "Staff (no tickets)",
  property_administrator: "Property administrator",
  assistant_property_manager: "Assistant property manager",
  janitor: "Property administrator",
  maintenance_manager: "Maintenance manager",
  worker: "Worker",
  rental_agent: "Rental agent",
};

export function roleNeedsBuildings(role: string | null | undefined): boolean {
  return role === "property_administrator" || role === "janitor";
}

export function maintenanceStatusLabel(status: string, locale: Locale): string {
  const map = locale === "fr" ? STATUS_LABEL_FR : STATUS_LABEL_EN;
  return map[status] ?? status;
}

export function maintenanceCategoryLabel(category: string, locale: Locale): string {
  const map = locale === "fr" ? CATEGORY_LABEL_FR : CATEGORY_LABEL_EN;
  return map[category] ?? category;
}

export function maintenanceRoleLabel(role: string | null | undefined, locale: Locale): string {
  if (!role) return "—";
  const map = locale === "fr" ? ROLE_LABEL_FR : ROLE_LABEL_EN;
  return map[role] ?? role;
}

/** Worker assign dropdown: prefer display name, show email for disambiguation. */
export function maintenanceWorkerPickerLabel(worker: {
  email: string;
  display_name?: string | null;
}): string {
  const name = worker.display_name?.trim();
  if (name) return `${name} (${worker.email})`;
  return worker.email;
}

export function maintenanceWorkerDisplayName(worker: {
  email: string;
  display_name?: string | null;
}): string {
  const name = worker.display_name?.trim();
  return name || worker.email;
}

export function maintenanceStatusClass(status: string): string {
  const map: Record<string, string> = {
    pending_owner: "admin-status admin-status-collecting",
    declined: "admin-status admin-status-rejected",
    open: "admin-status admin-status-submitted",
    waiting: "admin-status admin-status-collecting",
    closed: "admin-status admin-status-accepted",
  };
  return map[status] ?? "admin-status admin-status-draft";
}

/** Visit booked, tenant will be away, worker should bring keys. */
export function tenantNotHomeEntryAllowed(
  reply: string | null | undefined
): boolean {
  return (reply || "").trim().toLowerCase() === "absent";
}
