import { describe, expect, it } from "vitest";
import { formatAdminDateTime, formatMontrealDateTime } from "./adminDateTime";

describe("formatAdminDateTime", () => {
  it("formats ISO instants in the viewer time zone with a short zone label", () => {
    const iso = "2026-11-03T19:22:00.000Z";
    const en = formatAdminDateTime(iso, "en");
    const fr = formatAdminDateTime(iso, "fr");
    const expectedEn = new Date(iso).toLocaleString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    });
    const expectedFr = new Date(iso).toLocaleString("fr-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    });
    expect(en).toBe(expectedEn);
    expect(fr).toBe(expectedFr);
  });

  it("returns null for empty or invalid values", () => {
    expect(formatAdminDateTime(null, "en")).toBeNull();
    expect(formatAdminDateTime("", "fr")).toBeNull();
    expect(formatAdminDateTime("not-a-date", "en")).toBeNull();
  });
});

describe("formatMontrealDateTime", () => {
  it("formats ISO instants in America/Toronto labelled ET", () => {
    // 2026-11-03 19:22 UTC -> 14:22 EST (DST already ended)
    const en = formatMontrealDateTime("2026-11-03T19:22:00.000Z", "en");
    const fr = formatMontrealDateTime("2026-11-03T19:22:00.000Z", "fr");
    expect(en).toMatch(/2026/);
    expect(en).toMatch(/3/);
    expect(en).toMatch(/2:22|14:22/);
    expect(en).toMatch(/ET$/);
    expect(fr).toMatch(/2026/);
    expect(fr).toMatch(/14 h 22|14:22|2:22/);
    expect(fr).toMatch(/ET$/);
  });

  it("returns null for empty or invalid values", () => {
    expect(formatMontrealDateTime(null, "en")).toBeNull();
    expect(formatMontrealDateTime("", "fr")).toBeNull();
    expect(formatMontrealDateTime("not-a-date", "en")).toBeNull();
  });
});
