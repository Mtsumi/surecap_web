import { describe, expect, it } from "vitest";
import { formatRenewalMoney, formatRenewalValue } from "./renewalDisplay";

describe("formatRenewalMoney", () => {
  it("formats present rents with two decimals", () => {
    expect(formatRenewalMoney(1423)).toBe("$1423.00");
    expect(formatRenewalMoney(0)).toBe("$0.00");
  });

  it("shows a dash when rent is missing", () => {
    expect(formatRenewalMoney(null)).toBe("—");
    expect(formatRenewalMoney(undefined)).toBe("—");
    expect(formatRenewalMoney(Number.NaN)).toBe("—");
  });
});

describe("formatRenewalValue", () => {
  it("keeps present dates and day counts", () => {
    expect(formatRenewalValue("2027-08-31")).toBe("2027-08-31");
    expect(formatRenewalValue(12)).toBe("12");
    expect(formatRenewalValue(0)).toBe("0");
  });

  it("shows a dash when the value is missing", () => {
    expect(formatRenewalValue(null)).toBe("—");
    expect(formatRenewalValue(undefined)).toBe("—");
    expect(formatRenewalValue("")).toBe("—");
  });
});
