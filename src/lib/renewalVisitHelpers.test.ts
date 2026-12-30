import { describe, expect, it } from "vitest";
import {
  addCalendarDays,
  formatInviteSendSummary,
  groupSlotsByTorontoDay,
  inviteSendRowLabel,
  nextTorontoDays,
  torontoDayKey,
} from "./renewalVisitHelpers";

describe("torontoDayKey", () => {
  it("keeps a late-evening UTC instant on the previous Toronto day in winter", () => {
    expect(torontoDayKey("2026-12-30T04:30:00.000Z")).toBe("2026-12-29");
  });

  it("rolls to the Toronto calendar day at 05:00 UTC in winter", () => {
    expect(torontoDayKey("2026-12-30T05:00:00.000Z")).toBe("2026-12-30");
  });

  it("returns null for an invalid timestamp", () => {
    expect(torontoDayKey("not-a-date")).toBeNull();
  });
});

describe("groupSlotsByTorontoDay", () => {
  it("groups slots by Toronto day and sorts times within the day", () => {
    const grouped = groupSlotsByTorontoDay([
      { starts_at: "2026-12-30T16:00:00.000Z" },
      { starts_at: "2026-12-30T04:30:00.000Z" },
      { starts_at: "2026-12-30T15:00:00.000Z" },
    ]);
    expect(Array.from(grouped.keys()).sort()).toEqual(["2026-12-29", "2026-12-30"]);
    expect(grouped.get("2026-12-30")?.map((slot) => slot.starts_at)).toEqual([
      "2026-12-30T15:00:00.000Z",
      "2026-12-30T16:00:00.000Z",
    ]);
    expect(grouped.get("2026-12-29")).toHaveLength(1);
  });
});

describe("nextTorontoDays", () => {
  it("returns 14 Toronto days starting today", () => {
    const now = new Date("2026-12-30T18:00:00.000Z");
    const days = nextTorontoDays(14, now);
    expect(days).toHaveLength(14);
    expect(days[0]).toBe("2026-12-30");
    expect(days[13]).toBe(addCalendarDays("2026-12-30", 13));
  });
});

describe("formatInviteSendSummary", () => {
  it("uses the sent/failed banner copy", () => {
    expect(formatInviteSendSummary(8, 2)).toBe("Sent 8, 2 failed");
    expect(formatInviteSendSummary(0, 0)).toBe("Sent 0, 0 failed");
  });
});

describe("inviteSendRowLabel", () => {
  it("describes a successful email and text send", () => {
    expect(
      inviteSendRowLabel({
        ok: true,
        email_result: "sent",
        sms_result: "sent",
      })
    ).toBe("email sent, text sent");
  });

  it("marks skip reasons separately from failures", () => {
    expect(
      inviteSendRowLabel({ ok: false, reason: "already invited" })
    ).toBe("Skipped: already invited");
    expect(
      inviteSendRowLabel({ ok: false, reason: "smtp down" })
    ).toBe("Failed: smtp down");
  });
});
