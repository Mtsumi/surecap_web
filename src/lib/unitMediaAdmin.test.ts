import { describe, expect, it } from "vitest";
import type { AdminUser } from "./adminApi";
import { canApproveUnitMedia } from "./unitMediaAdmin";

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

describe("canApproveUnitMedia", () => {
  it("allows super admin and assistant property manager", () => {
    expect(canApproveUnitMedia(user({ is_super_admin: true }))).toBe(true);
    expect(
      canApproveUnitMedia(user({ maintenance_role: "assistant_property_manager" }))
    ).toBe(true);
  });

  it("denies janitors and workers", () => {
    expect(
      canApproveUnitMedia(user({ maintenance_role: "property_administrator" }))
    ).toBe(false);
    expect(canApproveUnitMedia(user({ maintenance_role: "worker" }))).toBe(false);
  });
});
