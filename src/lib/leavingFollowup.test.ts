import { describe, expect, it } from "vitest";
import { LEAVING_FOLLOWUP_OPTIONS, leavingAnswerLabelKey } from "./leavingFollowup";
import { notificationHref } from "./notificationHref";

describe("leaving tenant follow-up", () => {
  it("offers the three answers the API accepts", () => {
    expect(LEAVING_FOLLOWUP_OPTIONS.map((o) => o.answer)).toEqual([
      "might_stay",
      "wants_to_stay",
      "offer_refused",
    ]);
  });

  it("labels the last answer and leaves unanswered tenants blank", () => {
    expect(leavingAnswerLabelKey("might_stay")).toBe("leavingFollowupMightStay");
    expect(leavingAnswerLabelKey(null)).toBeNull();
  });

  it("opens the leaving tenants list from the janitor alert", () => {
    expect(
      notificationHref({
        kind: "renewal_leaving_followup",
        entity_type: "staff_task",
        entity_id: 7,
      })
    ).toBe("/admin/dashboard#leaving-tenants");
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
