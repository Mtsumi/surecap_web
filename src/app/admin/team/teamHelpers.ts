import type { AdminUser } from "@/lib/adminApi";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { maintenanceRoleLabel, userRoles } from "@/lib/maintenanceAdmin";
import type { Locale } from "@/lib/i18n";

export type TeamRoleFilter =
  | "all"
  | "super"
  | "property"
  | "maintenance"
  | "workers"
  | "agents";

/** Access choice encoded for create/edit forms (maps to is_super_admin + maintenance_role). */
export type TeamAccessValue =
  | "super_admin"
  | "assistant_property_manager"
  | "property_administrator"
  | "maintenance_manager"
  | "worker"
  | "staff"
  | "rental_agent"
  | "apps_only";

export type TeamAccessOption = {
  value: TeamAccessValue;
  /** When set, use i18n title; otherwise use maintenanceRoleLabel(value). */
  titleKey?: AdminMessageKey;
  descKey: AdminMessageKey;
};

export const TEAM_ACCESS_OPTIONS: TeamAccessOption[] = [
  {
    value: "super_admin",
    titleKey: "teamSuperAdmin",
    descKey: "teamRoleDescSuper",
  },
  {
    value: "assistant_property_manager",
    descKey: "teamRoleDescApm",
  },
  {
    value: "property_administrator",
    descKey: "teamRoleDescPa",
  },
  {
    value: "maintenance_manager",
    descKey: "teamRoleDescMm",
  },
  {
    value: "worker",
    descKey: "teamRoleDescWorker",
  },
  {
    value: "staff",
    titleKey: "teamRoleLabelStaff",
    descKey: "teamRoleDescStaff",
  },
  {
    value: "rental_agent",
    descKey: "teamRoleDescAgent",
  },
  {
    value: "apps_only",
    titleKey: "teamRoleLabelAppsOnly",
    descKey: "teamRoleDescAppsOnly",
  },
];

export function teamAccessTitle(
  option: TeamAccessOption,
  locale: Locale,
  t: (key: AdminMessageKey) => string
): string {
  if (option.titleKey) return t(option.titleKey);
  return maintenanceRoleLabel(option.value, locale);
}
/** Readable temporary password: length 12, mixed classes, no ambiguous chars. */
export function generateTempPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%";
  const all = upper + lower + digits + symbols;
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)]!;
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  for (let i = chars.length; i < 12; i++) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}

export function accessFromUser(user: AdminUser): TeamAccessValue {
  if (user.is_super_admin) return "super_admin";
  const role = user.maintenance_role;
  if (role === "assistant_property_manager") return "assistant_property_manager";
  if (role === "property_administrator" || role === "janitor") {
    return "property_administrator";
  }
  if (role === "maintenance_manager") return "maintenance_manager";
  if (role === "worker") return "worker";
  if (role === "staff") return "staff";
  if (role === "rental_agent") return "rental_agent";
  return "apps_only";
}

export function accessToApiFields(access: TeamAccessValue): {
  is_super_admin: boolean;
  maintenance_role: string | null;
} {
  switch (access) {
    case "super_admin":
      return { is_super_admin: true, maintenance_role: null };
    case "apps_only":
      return { is_super_admin: false, maintenance_role: null };
    default:
      return { is_super_admin: false, maintenance_role: access };
  }
}

export function accessNeedsBuildings(
  access: TeamAccessValue,
  extraRoles: string[] = []
): boolean {
  return (
    access === "property_administrator" ||
    access === "rental_agent" ||
    extraRoles.includes("property_administrator")
  );
}

/** Roles that can be added on top of the main role (#323). */
export const EXTRA_ROLE_OPTIONS = [
  "assistant_property_manager",
  "property_administrator",
  "maintenance_manager",
  "worker",
] as const;

/** Extra roles can sit on top of a main role, including super admin. */
export function accessAllowsExtraRoles(access: TeamAccessValue): boolean {
  return access !== "apps_only" && access !== "rental_agent";
}

export function extraRolesFromUser(user: AdminUser): string[] {
  return (user.extra_maintenance_roles ?? []).map((r) =>
    r === "janitor" ? "property_administrator" : r
  );
}

export function parseLoginEmails(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/[\s,;]+/)) {
    const email = part.trim().toLowerCase();
    if (email && !out.includes(email)) out.push(email);
  }
  return out;
}

export function matchesTeamFilter(
  user: AdminUser,
  filter: TeamRoleFilter
): boolean {
  if (filter === "all") return true;
  if (filter === "super") return user.is_super_admin;
  const roles = userRoles(user);
  if (filter === "property") {
    return roles.some(
      (role) =>
        role === "property_administrator" || role === "assistant_property_manager"
    );
  }
  if (filter === "maintenance") {
    return roles.some((role) => role === "maintenance_manager" || role === "staff");
  }
  if (filter === "workers") {
    return roles.includes("worker");
  }
  if (filter === "agents") {
    return roles.includes("rental_agent");
  }
  return true;
}

export function matchesTeamSearch(user: AdminUser, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const name = (user.display_name ?? "").toLowerCase();
  const email = user.email.toLowerCase();
  if (name.includes(q) || email.includes(q)) return true;
  return (user.login_emails ?? []).some((alias) => alias.toLowerCase().includes(q));
}

export function teamMemberDisplayName(user: AdminUser): string {
  const name = user.display_name?.trim();
  return name || user.email;
}

export function teamRoleBadgeLabel(
  user: AdminUser,
  locale: Locale,
  t: (key: AdminMessageKey) => string
): string {
  const extras = extraRolesFromUser(user).map((r) => maintenanceRoleLabel(r, locale));
  if (user.is_super_admin) {
    return extras.length ? [t("teamSuperAdmin"), ...extras].join(" + ") : t("teamSuperAdmin");
  }
  if (user.maintenance_role) {
    return [maintenanceRoleLabel(user.maintenance_role, locale), ...extras].join(" + ");
  }
  return t("teamRoleLabelAppsOnly");
}

export function teamRoleBadgeClass(user: AdminUser): string {
  if (!user.active) {
    return "bg-[var(--ml-paper)] text-[var(--ml-steel)]";
  }
  if (user.is_super_admin) {
    return "bg-[#243444] text-white";
  }
  const role = user.maintenance_role;
  if (role === "property_administrator" || role === "janitor") {
    return "bg-[#e8f0f8] text-[#1e4a6e]";
  }
  if (role === "assistant_property_manager") {
    return "bg-[#e4f3eb] text-[var(--ml-pine)]";
  }
  if (role === "maintenance_manager") {
    return "bg-[#fbf3e3] text-[var(--ml-amber)]";
  }
  if (role === "worker") {
    return "bg-[#f3eef8] text-[#5b3d7a]";
  }
  if (role === "staff") {
    return "bg-[var(--ml-paper)] text-[var(--ml-steel)]";
  }
  if (role === "rental_agent") {
    return "bg-[#fdeee6] text-[#8a3b12]";
  }
  return "bg-[#eef2f6] text-[var(--ml-ink)]";
}

/** Door code status for the Team list: none, valid until a date, or expired. */
export function doorCodeStatus(
  user: AdminUser
): { kind: "none" } | { kind: "valid"; renewBy: string } | { kind: "expired" } {
  if (!user.agent_door_code_set_at && !user.agent_door_code_renew_by) return { kind: "none" };
  if (user.agent_door_code_expired) return { kind: "expired" };
  return { kind: "valid", renewBy: user.agent_door_code_renew_by ?? "" };
}

/** Plain-language summary of one logged role/access change. */
export function describeRoleSnapshot(
  value: Record<string, unknown> | null,
  locale: Locale,
  t: (key: AdminMessageKey) => string
): string {
  if (!value) return "—";
  const parts: string[] = [];
  if (value.is_super_admin === true) parts.push(t("teamSuperAdmin"));
  const role = typeof value.maintenance_role === "string" ? value.maintenance_role : null;
  if (role) parts.push(maintenanceRoleLabel(role, locale));
  const extras = Array.isArray(value.extra_maintenance_roles)
    ? (value.extra_maintenance_roles as unknown[]).filter((r): r is string => typeof r === "string")
    : [];
  for (const r of extras) parts.push(maintenanceRoleLabel(r, locale));
  if (!parts.length) parts.push(t("teamRoleLabelAppsOnly"));
  const buildings = Array.isArray(value.janitor_building_ids)
    ? (value.janitor_building_ids as unknown[]).length
    : 0;
  if (buildings) parts.push(`${buildings} ${t("teamHistoryBuildings")}`);
  if (value.active === false) parts.push(t("teamInactive"));
  if (role === "rental_agent" && value.agent_app_access === false) {
    parts.push(t("teamAgentAccessOff"));
  }
  return parts.join(" · ");
}
