import type {
  DashboardApplicationStage,
  DashboardApplicationsSection,
  DashboardMaintenanceSection,
  DashboardRentMismatchSection,
  DashboardSection,
} from "./renewalPilotApi";

export const APPLICATION_STAGES: DashboardApplicationStage[] = [
  "unfinished",
  "pending_review",
  "awaiting_credit_check",
];

export type DashboardExtraSections = {
  applications: DashboardApplicationsSection | null;
  maintenance: DashboardMaintenanceSection | null;
  rentMismatch: DashboardRentMismatchSection | null;
};

/**
 * Pick the new sections out of the dashboard response.
 * Older API builds do not send `sections`, so every entry is null then.
 * A section is only returned when the server marks it visible.
 */
export function pickDashboardSections(
  sections: DashboardSection[] | null | undefined
): DashboardExtraSections {
  const list = Array.isArray(sections) ? sections : [];
  const find = <T extends DashboardSection>(key: T["key"]): T | null => {
    const found = list.find((s) => s && s.key === key) as T | undefined;
    return found && found.visible ? found : null;
  };
  return {
    applications: find<DashboardApplicationsSection>("applications"),
    maintenance: find<DashboardMaintenanceSection>("maintenance"),
    rentMismatch: find<DashboardRentMismatchSection>("rent_mismatch"),
  };
}

/** Stage tab to open first: the first stage with items, else Pending review. */
export function defaultApplicationStage(
  section: DashboardApplicationsSection
): DashboardApplicationStage {
  return (
    APPLICATION_STAGES.find((stage) => (section.counts?.[stage] ?? 0) > 0) ??
    "pending_review"
  );
}

export function applicationStageCount(
  section: DashboardApplicationsSection,
  stage: DashboardApplicationStage
): number {
  const counted = section.counts?.[stage];
  if (typeof counted === "number") return counted;
  return section.stages?.[stage]?.length ?? 0;
}

export function applicationHref(id: number): string {
  return "/admin/applications/" + id;
}

export function maintenanceTicketHref(id: number): string {
  return "/admin/maintenance/" + id;
}

/** Opens the renewal drawer on the renewals page. */
export function renewalDrawerHref(renewalId: number): string {
  return "/admin/renewals?renewal=" + renewalId;
}

/** Signed money difference, e.g. "+$50.00" or "-$25.00". */
export function formatRentDifference(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return sign + "$" + Math.abs(value).toFixed(2);
}
