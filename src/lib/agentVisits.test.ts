import { describe, expect, it } from "vitest";
import {
  CALENDAR_HOURS,
  formatTime,
  formatWhen,
  groupSlotsByDay,
  hourKey,
  toggleDay,
} from "./agentVisits";

describe("agent visits", () => {
  it("shows Montreal time in winter and summer", () => {
    expect(formatTime("2027-01-04T14:00:00Z", "en")).toBe("09:00");
    expect(formatTime("2027-07-05T13:00:00Z", "en")).toBe("09:00");
    expect(formatWhen("2027-01-05T01:45:00Z", "en")).toContain("January 4");
  });

  it("groups evening slots under the Montreal day, not the UTC day", () => {
    const groups = groupSlotsByDay(["2027-01-04T14:00:00Z", "2027-01-05T01:45:00Z"]);
    expect(groups).toHaveLength(1);
    expect(groups[0].day).toBe("2027-01-04");
  });

  it("matches the API calendar: 8:00 to 21:00", () => {
    expect(CALENDAR_HOURS[0]).toBe(8);
    expect(CALENDAR_HOURS[CALENDAR_HOURS.length - 1]).toBe(20);
    expect(hourKey("2027-01-04", 8)).toBe("2027-01-04T08");
  });

  it("fills then clears a day", () => {
    const full = toggleDay(new Set(["2027-01-04T09", "2027-01-05T09"]), "2027-01-04");
    expect(full.size).toBe(14);
    expect(Array.from(toggleDay(full, "2027-01-04"))).toEqual(["2027-01-05T09"]);
  });
});
