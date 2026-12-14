import { describe, expect, it } from "vitest";
import {
  canadianAddressHasCivic,
  extractCivicNumber,
  formattedAddressWithPostal,
  hasCanadianPostal,
  hasStreetNumberInComponents,
  isPickedCanadianAddress,
  placeSelectionHasCivic,
  resolvePickedAddress,
} from "./canadianPostal";

describe("canadianPostal", () => {
  it("detects a Canadian postal in free text", () => {
    expect(hasCanadianPostal("3400 avenue Linton")).toBe(false);
    expect(hasCanadianPostal("3400 Avenue Linton, Montréal, QC H3T 1A8")).toBe(true);
  });

  it("appends a missing postal to a formatted address", () => {
    expect(
      formattedAddressWithPostal("3400 Avenue Linton, Montreal, QC, Canada", "H3T 1A8")
    ).toContain("H3T 1A8");
  });

  it("requires a place id (postal alone is not enough)", () => {
    expect(isPickedCanadianAddress("3400 avenue Linton", "")).toBe(false);
    expect(isPickedCanadianAddress("3400 avenue Linton", "ChIJ123")).toBe(true);
    expect(
      isPickedCanadianAddress("3400 Avenue Linton, Montréal, QC H3T 1A8", "")
    ).toBe(false);
  });

  it("extracts a leading civic and rejects route-only Google picks", () => {
    expect(extractCivicNumber("3400 Avenue Linton, Montréal, QC H3T 1A8")).toBe("3400");
    expect(extractCivicNumber("26-8200 Avenue du Parc, Montréal")).toBe("8200");
    expect(extractCivicNumber("123Rue Coursol, Montréal")).toBe("123");
    expect(extractCivicNumber("Rue Coursol, Mirabel, QC J7N 1X8, Canada")).toBeNull();
    expect(canadianAddressHasCivic("Rue Coursol, Mirabel, QC J7N 1X8")).toBe(false);
    expect(
      hasStreetNumberInComponents([
        { long_name: "1040", types: ["street_number"] },
        { long_name: "Rue de Salaberry", types: ["route"] },
      ])
    ).toBe(true);
    expect(
      placeSelectionHasCivic("Rue Coursol, Mirabel, QC J7N 1X8", [
        { long_name: "Rue Coursol", types: ["route"] },
      ])
    ).toBe(false);
    expect(
      placeSelectionHasCivic("1040 Rue de Salaberry, Montréal", [
        { long_name: "1040", types: ["street_number"] },
      ])
    ).toBe(true);
  });

  it("prefers a numbered prediction description when details omit the civic", () => {
    const resolved = resolvePickedAddress({
      detailsFormatted: "Rue Coursol, Montréal, QC H2Y 1N9, Canada",
      predictionDescription: "123 Rue Coursol, Montréal, QC, Canada",
    });
    expect(resolved.hasCivic).toBe(true);
    expect(resolved.formatted).toMatch(/^123\b/);
    expect(resolved.formatted).toMatch(/H2Y\s*1N9/i);
  });
});
