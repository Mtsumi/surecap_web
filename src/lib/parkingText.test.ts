import { describe, expect, it } from "vitest";
import { parkingRent, pt } from "./parkingText";

describe("parking text", () => {
  it("fills in values", () => {
    expect(pt("en", "activeTitle", { spot: "5" })).toBe("Your spot is P5");
    expect(pt("fr", "sentBody", { email: "a@b.ca" })).toContain("a@b.ca");
  });

  it("charges the yearly price only for a full year", () => {
    const lot = { rent_full_year: 125, rent_short_term: 150 };
    expect(parkingRent(lot, 12)).toBe(125);
    expect(parkingRent(lot, 11)).toBe(150);
  });
});
