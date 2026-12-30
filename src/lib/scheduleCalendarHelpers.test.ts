import { describe, expect, it } from "vitest";
import {
  daysInclusive,
  groupScheduleEventsByDay,
  monthGridDays,
  scheduleEventClass,
  scheduleEventHref,
  shiftMonth,
  startOfWeekMonday,
  torontoMinutes,
  visibleScheduleRange,
  weekDays,
  weekEventBox,
} from "./scheduleCalendarHelpers";

describe("month and week grids", () => {
  it("starts the December 2026 month grid on Monday November 30", () => {
    const days = monthGridDays("2026-12-15");
    expect(days).toHaveLength(42);
    expect(days[0]).toBe("2026-11-30");
    expect(days[1]).toBe("2026-12-01");
    expect(days[31]).toBe("2026-12-31");
    expect(startOfWeekMonday("2026-12-30")).toBe("2026-12-28");
    expect(weekDays("2026-12-30")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });

  it("returns the visible API range for month and week", () => {
    expect(visibleScheduleRange("month", "2026-12-15")).toEqual({
      start: "2026-11-30",
      end: "2027-01-10",
    });
    expect(visibleScheduleRange("week", "2026-12-30")).toEqual({
      start: "2026-12-28",
      end: "2027-01-03",
    });
  });
});

describe("daysInclusive", () => {
  it("selects a drag range in either direction", () => {
    expect(daysInclusive("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(daysInclusive("2027-01-02", "2026-12-30")[0]).toBe("2026-12-30");
  });
});

describe("shiftMonth", () => {
  it("moves to the first of the next or previous month", () => {
    expect(shiftMonth("2026-12-30", 1)).toBe("2027-01-01");
    expect(shiftMonth("2026-01-15", -1)).toBe("2025-12-01");
  });
});

describe("groupScheduleEventsByDay", () => {
  it("groups events on the Toronto calendar day", () => {
    const grouped = groupScheduleEventsByDay([
      { type: "availability", starts_at: "2026-12-30T14:00:00.000Z" },
      { type: "day_off", starts_at: "2026-12-31T05:00:00.000Z" },
    ]);
    expect(grouped.get("2026-12-30")).toHaveLength(1);
    expect(grouped.get("2026-12-31")).toHaveLength(1);
  });
});

describe("scheduleEventClass", () => {
  it("maps each event type to its legend color", () => {
    expect(scheduleEventClass("availability")).toContain("ml-pine");
    expect(scheduleEventClass("renewal_visit")).toContain("#1e4a86");
    expect(scheduleEventClass("maintenance_visit")).toContain("#b45309");
    expect(scheduleEventClass("day_off")).toContain("ml-steel");
    expect(scheduleEventClass("inspection")).toContain("#6b21a8");
    expect(scheduleEventClass("maintenance_visit")).not.toBe(
      scheduleEventClass("inspection")
    );
  });
});

describe("scheduleEventHref", () => {
  it("opens a renewal visit on the renewal and a maintenance visit on the ticket", () => {
    expect(
      scheduleEventHref({ type: "renewal_visit", renewal_id: 42 })
    ).toBe("/admin/renewals?renewal=42");
    expect(
      scheduleEventHref({ type: "maintenance_visit", ticket_id: 9 })
    ).toBe("/admin/maintenance/9");
    expect(scheduleEventHref({ type: "availability" })).toBeNull();
  });
});

describe("weekEventBox", () => {
  it("places a Toronto morning window on the week grid", () => {
    expect(torontoMinutes("2026-12-30T14:00:00.000Z")).toBe(9 * 60);
    const box = weekEventBox(
      "2026-12-30T14:00:00.000Z",
      "2026-12-30T17:00:00.000Z"
    );
    expect(box).not.toBeNull();
    expect(box?.top).toBeGreaterThan(0);
    expect(box?.height).toBeGreaterThan(4);
  });
});
