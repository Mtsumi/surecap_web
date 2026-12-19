import { describe, expect, it } from "vitest";
import type { AdminUser } from "@/lib/adminApi";
import {
  adminHomePath,
  canAccessMaintenance,
  canAccessTenantDirectory,
  isRentalAgent,
} from "@/lib/maintenanceAdmin";
import {
  accessAllowsExtraRoles,
  accessFromUser,
  accessNeedsBuildings,
  doorCodeStatus,
  matchesTeamFilter,
} from "./teamHelpers";

const agent = (over: Partial<AdminUser> = {}): AdminUser => ({
  id: 7,
  email: "agent@agency.test",
  display_name: "Agent",
  is_super_admin: false,
  active: true,
  must_change_password: false,
  maintenance_role: "rental_agent",
  janitor_building_ids: [1],
  created_at: "2026-12-19T00:00:00Z",
  updated_at: "2026-12-19T00:00:00Z",
  ...over,
});

describe("rental agents", () => {
  it("never get staff pages", () => {
    const user = agent();
    expect(isRentalAgent(user)).toBe(true);
    expect(canAccessMaintenance(user)).toBe(false);
    expect(canAccessTenantDirectory(user)).toBe(false);
    expect(adminHomePath(user)).toBe("/admin/account");
  });

  it("need buildings and take no extra roles", () => {
    expect(accessFromUser(agent())).toBe("rental_agent");
    expect(accessNeedsBuildings("rental_agent")).toBe(true);
    expect(accessAllowsExtraRoles("rental_agent")).toBe(false);
    expect(matchesTeamFilter(agent(), "agents")).toBe(true);
    expect(matchesTeamFilter(agent(), "workers")).toBe(false);
  });

  it("show door code status", () => {
    expect(doorCodeStatus(agent()).kind).toBe("none");
    expect(
      doorCodeStatus(
        agent({ agent_door_code_set_at: "2026-12-19T00:00:00Z", agent_door_code_renew_by: "2027-03-19" })
      )
    ).toEqual({ kind: "valid", renewBy: "2027-03-19" });
    expect(
      doorCodeStatus(agent({ agent_door_code_set_at: "2026-01-01T00:00:00Z", agent_door_code_expired: true }))
        .kind
    ).toBe("expired");
  });
});
