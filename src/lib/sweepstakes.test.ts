import { describe, expect, it } from "vitest";
import { sweepstakesTaskFor, sweepstakesToday } from "./sweepstakes";

describe("sweepstakes rotation", () => {
  it("assigns one enabled task per day, in order, and repeats", () => {
    expect(sweepstakesTaskFor("2026-12-19")?.id).toBe("test-ticket");
    expect(sweepstakesTaskFor("2026-12-20")?.id).toBe("fake-application");
    expect(sweepstakesTaskFor("2026-12-21")?.id).toBe("review-application");
    expect(sweepstakesTaskFor("2026-12-22")?.id).toBe("close-test-ticket");
    expect(sweepstakesTaskFor("2026-12-23")?.id).toBe("test-ticket");
    expect(sweepstakesTaskFor("2026-12-24")?.id).toBe("fake-application");
  });

  it("skips the disabled tenant check and days outside the contest", () => {
    for (const day of ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"]) {
      expect(sweepstakesTaskFor(day)?.id).not.toBe("tenant-info-check");
    }
    expect(sweepstakesTaskFor("2026-12-18")).toBeNull();
    expect(sweepstakesTaskFor("2026-12-25")).toBeNull();
  });

  it("uses Montreal time for today's date", () => {
    // 2026-12-20 03:00 UTC is still Dec 19 in Montreal.
    expect(sweepstakesToday(new Date("2026-12-20T03:00:00Z"))).toBe("2026-12-19");
  });
});
