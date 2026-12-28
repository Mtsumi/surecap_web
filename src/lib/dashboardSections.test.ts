import { describe, expect, it } from "vitest";
import {
  applicationHref,
  applicationStageCount,
  defaultApplicationStage,
  formatRentDifference,
  maintenanceTicketHref,
  pickDashboardSections,
  renewalDrawerHref,
} from "./dashboardSections";
import type {
  DashboardApplicationsSection,
  DashboardSection,
} from "./renewalPilotApi";

function applications(
  counts: Partial<Record<"unfinished" | "pending_review" | "awaiting_credit_check", number>>,
  visible = true
): DashboardApplicationsSection {
  return {
    key: "applications",
    visible,
    counts: {
      unfinished: counts.unfinished ?? 0,
      pending_review: counts.pending_review ?? 0,
      awaiting_credit_check: counts.awaiting_credit_check ?? 0,
      total:
        (counts.unfinished ?? 0) +
        (counts.pending_review ?? 0) +
        (counts.awaiting_credit_check ?? 0),
    },
    stages: { unfinished: [], pending_review: [], awaiting_credit_check: [] },
  };
}

describe("pickDashboardSections", () => {
  it("hides every new section when the API does not send sections", () => {
    expect(pickDashboardSections(undefined)).toEqual({
      applications: null,
      maintenance: null,
      rentMismatch: null,
    });
    expect(pickDashboardSections(null).applications).toBeNull();
  });

  it("returns visible sections and drops hidden ones", () => {
    const sections: DashboardSection[] = [
      applications({ pending_review: 2 }),
      {
        key: "maintenance",
        visible: true,
        mode: "waiting_on_me",
        counts: { shown: 0, open_visible: 3, urgent: 0 },
        items: [],
      },
      { key: "rent_mismatch", visible: false, count: 0, items: [] },
    ];
    const picked = pickDashboardSections(sections);
    expect(picked.applications?.counts.pending_review).toBe(2);
    expect(picked.maintenance?.mode).toBe("waiting_on_me");
    expect(picked.rentMismatch).toBeNull();
  });

  it("hides applications when the server marks them not visible", () => {
    const picked = pickDashboardSections([applications({}, false)]);
    expect(picked.applications).toBeNull();
  });
});

describe("application stages", () => {
  it("opens on the first stage that has items", () => {
    expect(defaultApplicationStage(applications({ awaiting_credit_check: 1 }))).toBe(
      "awaiting_credit_check"
    );
    expect(
      defaultApplicationStage(applications({ unfinished: 1, pending_review: 4 }))
    ).toBe("unfinished");
  });

  it("falls back to pending review when every stage is empty", () => {
    expect(defaultApplicationStage(applications({}))).toBe("pending_review");
  });

  it("reads the stage count", () => {
    expect(applicationStageCount(applications({ pending_review: 5 }), "pending_review")).toBe(5);
  });
});

describe("dashboard links", () => {
  it("links rows to the application, ticket and renewal drawer", () => {
    expect(applicationHref(12)).toBe("/admin/applications/12");
    expect(maintenanceTicketHref(7)).toBe("/admin/maintenance/7");
    expect(renewalDrawerHref(84)).toBe("/admin/renewals?renewal=84");
  });
});

describe("formatRentDifference", () => {
  it("shows the sign of the difference", () => {
    expect(formatRentDifference(50)).toBe("+$50.00");
    expect(formatRentDifference(-25.5)).toBe("-$25.50");
    expect(formatRentDifference(null)).toBe("—");
  });
});
