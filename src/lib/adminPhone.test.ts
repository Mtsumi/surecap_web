import { describe, expect, it } from "vitest";
import { adminPhoneHref, formatAdminPhone } from "./adminPhone";

describe("formatAdminPhone", () => {
  it("adds +1 and groups a 10-digit Canadian number", () => {
    expect(formatAdminPhone("5145550100")).toBe("+1 514 555 0100");
    expect(formatAdminPhone("+15145550100")).toBe("+1 514 555 0100");
  });

  it("returns an empty string when the phone is missing", () => {
    expect(formatAdminPhone(null)).toBe("");
    expect(formatAdminPhone("")).toBe("");
  });
});

describe("adminPhoneHref", () => {
  it("builds a tel link with the country code", () => {
    expect(adminPhoneHref("5145550100")).toBe("tel:+15145550100");
  });
});
