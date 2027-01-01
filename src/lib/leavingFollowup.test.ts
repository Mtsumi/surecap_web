import { describe, expect, it } from "vitest";
import { LEAVING_FOLLOWUP_OPTIONS } from "./leavingFollowup";
import { notificationHref } from "./notificationHref";

describe("leaving tenant follow-up", () => {
  it("offers the three answers the API accepts", () => {
    expect(LEAVING_FOLLOWUP_OPTIONS.map((o) => o.answer)).toEqual([
      "still_leaving",
      "might_stay",
      "wants_to_stay",
    ]);
  });

  it("opens the dashboard for the janitor and the renewal for the office", () => {
    expect(
      notificationHref({
        kind: "renewal_leaving_followup",
        entity_type: "staff_task",
        entity_id: 7,
      })
    ).toBe("/admin/dashboard#tasks-section");
    expect(
      notificationHref({
        kind: "renewal_leaving_may_stay",
        entity_type: "lease_renewal",
        entity_id: 9,
      })
    ).toBe("/admin/renewals?renewal=9");
  });

  it("leaves other renewal alerts unchanged", () => {
    expect(
      notificationHref({
        kind: "renewal_task_opened",
        entity_type: "staff_task",
        entity_id: 7,
      })
    ).toBe("/admin/notifications");
  });
});
