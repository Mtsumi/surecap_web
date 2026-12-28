"use client";

import Link from "next/link";
import { useState } from "react";
import { useAdminLocaleContext } from "@/app/admin/AdminLocaleContext";
import { formatAdminDateTime } from "@/lib/adminDateTime";
import { adminUi, applicationStatusClass } from "@/lib/adminUi";
import {
  APPLICATION_STAGES,
  applicationHref,
  applicationStageCount,
  defaultApplicationStage,
  formatRentDifference,
  maintenanceTicketHref,
  pickDashboardSections,
  renewalDrawerHref,
} from "@/lib/dashboardSections";
import {
  maintenanceCategoryLabel,
  maintenanceStatusClass,
  maintenanceStatusLabel,
} from "@/lib/maintenanceAdmin";
import { formatRenewalMoney } from "@/lib/renewalDisplay";
import type {
  DashboardApplicationStage,
  DashboardSection,
} from "@/lib/renewalPilotApi";

const actionClass =
  "inline-flex items-center rounded-md border border-[var(--ml-border)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ml-ink)] transition hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent)]";

const countBadgeClass =
  "ml-2 rounded-full bg-[var(--ml-paper)] px-2 py-0.5 text-xs font-semibold text-[var(--ml-steel)]";

function placeLabel(
  building: string | null,
  unit: string | null,
  fallback?: string | null
): string {
  const parts = [building, unit].filter(Boolean);
  if (parts.length === 0) return fallback || "-";
  return parts.join(" · ");
}

/**
 * Applications, Maintenance and Rent mismatch on the admin dashboard.
 * Renders nothing when the API does not send `sections` yet.
 */
export default function DashboardExtraSections({
  sections,
}: {
  sections: DashboardSection[] | null | undefined;
}) {
  const { t, locale } = useAdminLocaleContext();
  const picked = pickDashboardSections(sections);
  const { applications, maintenance, rentMismatch } = picked;

  const [chosenStage, setChosenStage] =
    useState<DashboardApplicationStage | null>(null);

  if (!applications && !maintenance && !rentMismatch) return null;

  const stage = applications
    ? chosenStage ?? defaultApplicationStage(applications)
    : "pending_review";

  const stageLabel = (s: DashboardApplicationStage): string => {
    if (s === "unfinished") return t("dashboardAppUnfinished");
    if (s === "pending_review") return t("dashboardAppPendingReview");
    return t("dashboardAppAwaitingCredit");
  };

  const stageItems = applications?.stages?.[stage] ?? [];
  const waitingOnMe = maintenance?.mode === "waiting_on_me";

  return (
    <>
      {applications ? (
        <section id="applications-section" className={adminUi.card}>
          <div
            className={
              adminUi.cardHeader +
              " flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            }
          >
            <div>
              <h2 className="text-base font-semibold text-[var(--ml-ink)]">
                {t("dashboardAppsTitle")}
                <span className={countBadgeClass}>
                  {applications.counts?.total ?? 0}
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ml-steel)]">
                {t("dashboardAppsHint")}
              </p>
            </div>
            <div
              className="flex flex-wrap gap-1.5"
              role="tablist"
              aria-label={t("dashboardAppsTitle")}
            >
              {APPLICATION_STAGES.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="tab"
                  aria-selected={stage === s}
                  onClick={() => setChosenStage(s)}
                  className={stage === s ? adminUi.chipActive : adminUi.chip}
                >
                  {stageLabel(s)} ({applicationStageCount(applications, s)})
                </button>
              ))}
            </div>
          </div>

          {stageItems.length === 0 ? (
            <div className="px-5 py-6 text-sm text-[var(--ml-steel)]">
              {t("dashboardAppsEmpty")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className={adminUi.table}>
                <thead>
                  <tr>
                    <th>{t("dashboardColApplicant")}</th>
                    <th>{t("dashboardColBuilding")}</th>
                    <th>{t("dashboardColUnit")}</th>
                    <th>{t("dashboardColStatus")}</th>
                    <th>{t("dashboardColUpdated")}</th>
                    <th className="text-right">{t("dashboardColAction")}</th>
                  </tr>
                </thead>
                <tbody>
                  {stageItems.map((item) => (
                    <tr key={item.id}>
                      <td className="font-medium text-[var(--ml-ink)]">
                        {item.applicant_name || "-"}
                      </td>
                      <td>{item.building_name || "-"}</td>
                      <td className="font-semibold text-[var(--ml-ink)]">
                        {item.unit_number || "-"}
                      </td>
                      <td>
                        <span className={applicationStatusClass(item.status)}>
                          {stageLabel(stage)}
                        </span>
                      </td>
                      <td className="text-xs text-[var(--ml-steel)]">
                        {formatAdminDateTime(item.updated_at, locale) || "-"}
                      </td>
                      <td className="text-right">
                        <Link href={applicationHref(item.id)} className={actionClass}>
                          {t("dashboardOpenRenewal")}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {maintenance ? (
        <section id="maintenance-section" className={adminUi.card}>
          <div
            className={
              adminUi.cardHeader +
              " flex flex-wrap items-start justify-between gap-2"
            }
          >
            <div>
              <h2 className="text-base font-semibold text-[var(--ml-ink)]">
                {t("dashboardMaintTitle")}
                <span className={countBadgeClass}>
                  {maintenance.items.length}
                </span>
                {maintenance.counts?.urgent > 0 ? (
                  <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200">
                    {maintenance.counts.urgent} {t("dashboardUrgent").toLowerCase()}
                  </span>
                ) : null}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ml-steel)]">
                {waitingOnMe
                  ? t("dashboardMaintHintWaiting")
                  : t("dashboardMaintHintAll")}
                {waitingOnMe
                  ? " " +
                    t("dashboardMaintOpenVisible").replace(
                      "{count}",
                      String(maintenance.counts?.open_visible ?? 0)
                    )
                  : ""}
              </p>
            </div>
            <Link href="/admin/maintenance" className={adminUi.link}>
              {t("dashboardAllTickets")}
            </Link>
          </div>

          {maintenance.items.length === 0 ? (
            <div className="px-5 py-6 text-sm text-[var(--ml-steel)]">
              {waitingOnMe
                ? t("dashboardMaintEmptyWaiting")
                : t("dashboardMaintEmpty")}
            </div>
          ) : (
            <ul className="divide-y divide-[var(--ml-border)]">
              {maintenance.items.map((ticket) => (
                <li
                  key={ticket.id}
                  className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--ml-ink)]">
                        {placeLabel(
                          ticket.building_name,
                          ticket.unit_number,
                          ticket.location_label
                        )}
                      </span>
                      {ticket.urgent ? (
                        <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200">
                          {t("dashboardUrgent")}
                        </span>
                      ) : null}
                      <span className={maintenanceStatusClass(ticket.status)}>
                        {maintenanceStatusLabel(ticket.status, locale)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ml-steel)]">
                      {[
                        ticket.title,
                        ticket.category
                          ? maintenanceCategoryLabel(ticket.category, locale)
                          : null,
                        formatAdminDateTime(ticket.created_at, locale),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <Link
                    href={maintenanceTicketHref(ticket.id)}
                    className={
                      actionClass + " shrink-0 self-start sm:self-center"
                    }
                  >
                    {t("dashboardOpenRenewal")}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {rentMismatch ? (
        <section id="rent-mismatch-section" className={adminUi.card}>
          <div className={adminUi.cardHeader}>
            <h2 className="text-base font-semibold text-[var(--ml-ink)]">
              {t("dashboardRentMismatchTitle")}
              <span className={countBadgeClass}>{rentMismatch.items.length}</span>
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ml-steel)]">
              {t("dashboardRentMismatchHint")}
            </p>
          </div>

          {rentMismatch.items.length === 0 ? (
            <div className="px-5 py-6 text-sm text-[var(--ml-steel)]">
              {t("dashboardRentMismatchEmpty")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className={adminUi.table}>
                <thead>
                  <tr>
                    <th>{t("dashboardColBuilding")}</th>
                    <th>{t("dashboardColUnit")}</th>
                    <th>{t("dashboardColUnitRent")}</th>
                    <th>{t("dashboardColLeaseRent")}</th>
                    <th>{t("dashboardColDifference")}</th>
                    <th className="text-right">{t("dashboardColAction")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rentMismatch.items.map((item) => (
                    <tr key={item.renewal_id}>
                      <td className="font-medium text-[var(--ml-ink)]">
                        {item.building_name || "-"}
                      </td>
                      <td className="font-semibold text-[var(--ml-ink)]">
                        {item.unit_number || "-"}
                      </td>
                      <td>{formatRenewalMoney(item.unit_rent)}</td>
                      <td>{formatRenewalMoney(item.renewal_current_rent)}</td>
                      <td className="font-medium text-[var(--ml-ink)]">
                        {formatRentDifference(item.difference)}
                      </td>
                      <td className="text-right">
                        <Link
                          href={renewalDrawerHref(item.renewal_id)}
                          className={actionClass}
                        >
                          {t("dashboardOpenRenewal")}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
    </>
  );
}
