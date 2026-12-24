import { describe, expect, it } from "vitest";
import {
  creditCheckGaps,
  emptyChecklist,
  type DueDiligenceMember,
} from "./janitorChecklist";

const member = (over: Partial<DueDiligenceMember>): DueDiligenceMember => ({
  id: 1,
  role: "primary",
  member_status: "submitted",
  name: "Ada",
  identity: { applies: true, ready_for_accept: true },
  ...over,
});

describe("creditCheckGaps", () => {
  it("lists identity and checklist gaps per applicant", () => {
    const gaps = creditCheckGaps(emptyChecklist(), [
      member({
        id: 1,
        name: "Ada",
        identity: { applies: true, ready_for_accept: false },
      }),
      member({
        id: 2,
        role: "guarantor",
        name: "Bea",
        identity: { applies: true, ready_for_accept: true },
      }),
    ]);
    expect(gaps).toEqual([
      {
        memberId: 1,
        name: "Ada",
        missing: ["identity", "called_employer", "called_landlord", "checked_social"],
      },
      {
        memberId: 2,
        name: "Bea",
        missing: ["called_employer", "checked_social"],
      },
    ]);
  });
});
