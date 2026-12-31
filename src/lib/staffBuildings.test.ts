import { describe, expect, it } from "vitest";
import type { AdminUser } from "./adminApi";
import {
  canAccessStaffBuildings,
  canManageBuildings,
  staffBuildingsShowSearch,
} from "./maintenanceAdmin";
import {
  isInactiveBuilding,
  mediaStatusKey,
  unitStatusKey,
  videoExceedsLimit,
} from "./staffBuildings";

function user(partial: Partial<AdminUser>): AdminUser {
  return {
    id: 1,
    email: "a@test.com",
    display_name: null,
    is_super_admin: false,
    active: true,
    must_change_password: false,
    maintenance_role: null,
    janitor_building_ids: null,
    created_at: "",
    updated_at: "",
    ...partial,
  };
}

describe("canAccessStaffBuildings", () => {
  it("allows janitors, APM, MM, classic admin, and super admin", () => {
    expect(canAccessStaffBuildings(user({ is_super_admin: true }))).toBe(true);
    expect(canAccessStaffBuildings(user({ maintenance_role: null }))).toBe(true);
    expect(
      canAccessStaffBuildings(user({ maintenance_role: "property_administrator" }))
    ).toBe(true);
    expect(
      canAccessStaffBuildings(user({ maintenance_role: "assistant_property_manager" }))
    ).toBe(true);
    expect(
      canAccessStaffBuildings(user({ maintenance_role: "maintenance_manager" }))
    ).toBe(true);
  });

  it("denies workers and staff", () => {
    expect(canAccessStaffBuildings(user({ maintenance_role: "worker" }))).toBe(false);
    expect(canAccessStaffBuildings(user({ maintenance_role: "staff" }))).toBe(false);
  });
});

describe("staffBuildingsShowSearch", () => {
  it("shows search for admins and hides it for janitors", () => {
    expect(staffBuildingsShowSearch(user({ is_super_admin: true }))).toBe(true);
    expect(staffBuildingsShowSearch(user({ maintenance_role: null }))).toBe(true);
    expect(
      staffBuildingsShowSearch(user({ maintenance_role: "property_administrator" }))
    ).toBe(false);
  });
});

describe("canManageBuildings", () => {
  it("is limited to super admin and classic admin", () => {
    expect(canManageBuildings(user({ is_super_admin: true }))).toBe(true);
    expect(canManageBuildings(user({ maintenance_role: null }))).toBe(true);
    expect(
      canManageBuildings(user({ maintenance_role: "property_administrator" }))
    ).toBe(false);
  });
});

describe("staff building helpers", () => {
  it("flags inactive buildings and maps status chips", () => {
    expect(isInactiveBuilding({ active: false })).toBe(true);
    expect(isInactiveBuilding({ active: true })).toBe(false);
    expect(isInactiveBuilding({})).toBe(false);
    expect(unitStatusKey("for_rent")).toBe("myBuildingsStatusForRent");
    expect(mediaStatusKey("rejected")).toBe("myBuildingsMediaRejected");
  });

  it("rejects videos over 80 MB", () => {
    const big = new File([new Uint8Array(10)], "clip.mp4", { type: "video/mp4" });
    Object.defineProperty(big, "size", { value: 80 * 1024 * 1024 + 1 });
    expect(videoExceedsLimit(big)).toBe(true);
    const photo = new File([new Uint8Array(10)], "a.jpg", { type: "image/jpeg" });
    Object.defineProperty(photo, "size", { value: 80 * 1024 * 1024 + 1 });
    expect(videoExceedsLimit(photo)).toBe(false);
  });
});
