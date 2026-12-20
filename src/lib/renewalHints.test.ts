import { describe, expect, it } from "vitest";
import {
  renewalDaysLeftHint,
  renewalStatusHint,
  visibleRenewalNotes,
} from "./renewalHints";

describe("renewalStatusHint", () => {
  it("explains Steve's sheet codes", () => {
    expect(renewalStatusHint("RC")).toBe("Renewal concluded");
    expect(renewalStatusHint("dd")).toBe("Deadline passed, no increase this year");
    expect(renewalStatusHint("ZZ")).toBeNull();
  });
});

describe("renewalDaysLeftHint", () => {
  it("explains countdown numbers and sheet labels", () => {
    expect(renewalDaysLeftHint(12)).toBe("Days remaining in this status window");
    expect(renewalDaysLeftHint(-3)).toBe("Deadline passed");
    expect(renewalDaysLeftHint("NA")).toBe("No countdown for this status");
    expect(renewalDaysLeftHint("VAC")).toBe("Availability date has passed");
    expect(renewalDaysLeftHint("Entrer date")).toBe("Enter the status date");
  });
});

describe("visibleRenewalNotes", () => {
  it("hides importer debug notes and keeps real comments", () => {
    expect(
      visibleRenewalNotes(
        "Lease renewal row 2 proposed: TAL; Lease renewal row 2 days: NA"
      )
    ).toBeNull();
    expect(
      visibleRenewalNotes(
        "Call after 5pm; Lease renewal row 2 proposed: TAL; Tenant info row 4 start: NA"
      )
    ).toBe("Call after 5pm");
  });
});
