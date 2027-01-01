import { describe, expect, it } from "vitest";
import {
  acceptedIncreasePercent,
  acceptedIncreaseShare,
  afterVisitStatusLabel,
} from "./renewalAfterVisit";

describe("renewal after-visit helpers", () => {
  it("shows plain words next to status codes", () => {
    expect(afterVisitStatusLabel("AD")).toBe("AD — notice to deliver");
    expect(afterVisitStatusLabel("LR", "fr")).toContain("avis remis");
  });

  it("computes the share of the requested increase", () => {
    expect(acceptedIncreaseShare(1000, 1050, 1040)).toBeCloseTo(0.8);
    expect(acceptedIncreasePercent(acceptedIncreaseShare(1000, 1050, 1020))).toBe(40);
  });
});
