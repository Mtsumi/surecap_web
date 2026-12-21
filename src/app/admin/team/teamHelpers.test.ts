import { describe, expect, it } from "vitest";
import type { AdminUser } from "@/lib/adminApi";
import {
  accessAllowsExtraRoles,
  matchesTeamFilter,
  matchesTeamSearch,
  teamRoleBadgeLabel,
} from "./teamHelpers";

const baseUser = (over: Partial<AdminUser>): AdminUser => ({
  id: 1,
  email: "a@example.com",
  display_name: null,
  is_super_admin: false,
  active: true,
  must_change_password: false,
  maintenance_role: null,
  janitor_building_ids: null,
  extra_maintenance_roles: null,
  login_emails: null,
  created_at: "",
  updated_at: "",
  ...over,
});

describe("matchesTeamFilter", () => {
  it("includes extra roles so a janitor+worker shows under Workers", () => {
    const basile = baseUser({
      display_name: "Basile",
      maintenance_role: "janitor",
      extra_maintenance_roles: ["worker"],
    });
    expect(matchesTeamFilter(basile, "workers")).toBe(true);
    expect(matchesTeamFilter(basile, "property")).toBe(true);
    expect(matchesTeamFilter(basile, "maintenance")).toBe(false);
    expect(matchesTeamFilter(basile, "super")).toBe(false);
  });

  it("matches APM + building admin under property", () => {
    const irene = baseUser({
      maintenance_role: "assistant_property_manager",
      extra_maintenance_roles: ["property_administrator"],
    });
    expect(matchesTeamFilter(irene, "property")).toBe(true);
    expect(matchesTeamFilter(irene, "workers")).toBe(false);
  });

  it("matches extra maintenance manager on a super admin", () => {
    const steve = baseUser({
      is_super_admin: true,
      extra_maintenance_roles: ["maintenance_manager"],
    });
    expect(matchesTeamFilter(steve, "super")).toBe(true);
    expect(matchesTeamFilter(steve, "maintenance")).toBe(true);
  });
});

describe("accessAllowsExtraRoles", () => {
  it("allows extra roles on super admin and staff, not apps-only", () => {
    expect(accessAllowsExtraRoles("super_admin")).toBe(true);
    expect(accessAllowsExtraRoles("assistant_property_manager")).toBe(true);
    expect(accessAllowsExtraRoles("apps_only")).toBe(false);
  });
});

describe("matchesTeamSearch", () => {
  it("matches extra login emails", () => {
    const chris = baseUser({
      email: "mistral@example.com",
      login_emails: ["chris@example.com"],
    });
    expect(matchesTeamSearch(chris, "chris@")).toBe(true);
    expect(matchesTeamSearch(chris, "nobody")).toBe(false);
  });
});

describe("teamRoleBadgeLabel", () => {
  it("appends extra roles to super admin", () => {
    const label = teamRoleBadgeLabel(
      baseUser({
        is_super_admin: true,
        extra_maintenance_roles: ["maintenance_manager"],
      }),
      "en",
      (key) => (key === "teamSuperAdmin" ? "Super admin" : key)
    );
    expect(label).toContain("Super admin");
    expect(label.toLowerCase()).toContain("maintenance");
  });
});
