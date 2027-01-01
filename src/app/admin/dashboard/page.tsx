"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAdminLocaleContext } from "@/app/admin/AdminLocaleContext";
import DashboardExtraSections from "./DashboardExtraSections";
import LeavingFollowupActions from "./LeavingFollowupActions";
import { formatAdminDateTime } from "@/lib/adminDateTime";
import { adminUi } from "@/lib/adminUi";
import { LEAVING_FOLLOWUP_TASK } from "@/lib/leavingFollowup";
import { formatRenewalMoney } from "@/lib/renewalDisplay";
import {
  type DashboardTaskCategory,
  type DashboardTaskItem,
  type StaffDashboardResponse,
  getStaffDashboard,
} from "@/lib/renewalPilotApi";

const TASK_CATEGORIES: DashboardTaskCategory[] = [
  "renewal",
  "late_rent",
  "inspection",
  "other",
];

function formatShortDate(isoDate: string | null, locale: "fr" | "en"): string {
  if (!isoDate) return "-";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const parsed = new Date(
    Number(parts[0]),
    Number(parts[1]) - 1,
    Number(parts[2])
  );
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function taskTypeLabel(taskType: string, locale: "fr" | "en"): string {
  const fr: Record<string, string> = {
    renewal_visit: "Planifier la visite",
    renewal_delivery: "Remettre l'avis",
    renewal_remaining_signature: "Signature restante",
    renewal_answer: "Noter la réponse",
    renewal_confirm_no_refusal: "Confirmer aucun refus",
    renewal_refusal_check: "Vérifier le refus",
    renewal_leaving_followup: "Relancer le locataire qui part",
    late_rent: "Loyer en retard",
    inspection: "Inspection",
    other: "Autre tâche",
  };
  const en: Record<string, string> = {
    renewal_visit: "Book delivery visit",
    renewal_delivery: "Deliver notice",
    renewal_remaining_signature: "Collect remaining signature",
    renewal_answer: "Record tenant answer",
    renewal_confirm_no_refusal: "Confirm no refusal",
    renewal_refusal_check: "Review refusal email",
    renewal_leaving_followup: "Follow up with leaving tenant",
    late_rent: "Late rent",
    inspection: "Inspection",
    other: "Other task",
  };
  return (locale === "fr" ? fr : en)[taskType] ?? taskType;
}

export default function AdminDashboardPage() {
  const { t, locale } = useAdminLocaleContext();
  const [data, setData] = useState<StaffDashboardResponse | null>(null);
  const [buildingId, setBuildingId] = useState<string>("");
  const [selectedType, setSelectedType] = useState<"all" | DashboardTaskCategory>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (selectedBuildingId: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await getStaffDashboard({
          building_id: selectedBuildingId ? Number(selectedBuildingId) : null,
        });
        setData(res);
      } catch (e) {
        setError(e instanceof Error ? e.message : t("dashboardLoadError"));
      } finally {
        setLoading(false);
      }
    },
    [t]
  );

  useEffect(() => {
    void load(buildingId);
  }, [buildingId, load]);

  const categoryLabel = (cat: DashboardTaskCategory): string => {
    switch (cat) {
      case "renewal":
        return t("dashboardTypeRenewal");
      case "late_rent":
        return t("dashboardTypeLateRent");
      case "inspection":
        return t("dashboardTypeInspection");
      case "other":
        return t("dashboardTypeOther");
    }
  };

  const statusLabel = (status: string): string => {
    if (status === "AV") return t("dashboardStatusAv");
    if (status === "AD") return t("dashboardStatusAd");
    return status;
  };

  const taskTimingBadge = (task: DashboardTaskItem) => {
    if (task.overdue && task.days_late != null && task.days_late > 0) {
      return (
        <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200">
          {t("dashboardLateByDays").replace("{days}", String(task.days_late))}
        </span>
      );
    }
    if (task.days_left === 0) {
      return (
        <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
          {t("dashboardDueToday")}
        </span>
      );
    }
    if (task.days_left != null && task.days_left > 0) {
      return (
        <span className="inline-flex items-center rounded-full bg-[var(--ml-paper)] px-2.5 py-0.5 text-xs font-medium text-[var(--ml-steel)] ring-1 ring-inset ring-[var(--ml-border)]">
          {t("dashboardDueInDays").replace("{days}", String(task.days_left))}
        </span>
      );
    }
    return (
      <span className="text-xs text-[var(--ml-steel)]">
        {t("dashboardNoDueDate")}
      </span>
    );
  };

  const visibleCategories: DashboardTaskCategory[] =
    selectedType === "all" ? TASK_CATEGORIES : [selectedType];

  const statCardClass = adminUi.cardPad + " block transition hover:border-[var(--ml-accent)]";
  const headerRowClass = adminUi.cardHeader + " flex flex-wrap items-center justify-between gap-2";
  const catHeaderClass = adminUi.cardHeader + " flex items-center justify-between";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className={adminUi.pageTitle}>{t("dashboardTitle")}</h1>
          <p className={adminUi.pageSubtitle}>
            {data?.is_super_admin
              ? t("dashboardSubtitleSuper")
              : t("dashboardSubtitleStaff")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data && data.buildings.length > 1 ? (
            <label className="flex items-center gap-2 text-xs font-medium text-[var(--ml-steel)]">
              <span>{t("dashboardBuildingLabel")}</span>
              <select
                aria-label={t("dashboardBuildingLabel")}
                value={buildingId}
                onChange={(e) => setBuildingId(e.target.value)}
                className="rounded-lg border border-[var(--ml-border)] bg-white px-3 py-2 text-sm text-[var(--ml-ink)] shadow-sm focus:border-[var(--ml-accent)] focus:outline-none"
              >
                <option value="">{t("dashboardAllBuildings")}</option>
                {data.buildings.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <button
            type="button"
            onClick={() => void load(buildingId)}
            disabled={loading}
            className={adminUi.btnSecondary}
          >
            {t("dashboardRefresh")}
          </button>
        </div>
      </div>

      {error ? <div className={adminUi.alertError}>{error}</div> : null}

      {loading && !data ? (
        <div className={adminUi.cardPad}>
          <p className="text-sm text-[var(--ml-steel)]">{t("loading")}</p>
        </div>
      ) : null}

      {data ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {data.is_super_admin ? (
              <>
                <a href="#needs-increase" className={statCardClass}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">
                    {t("dashboardStatNeedsIncrease")}
                  </p>
                  <div className="mt-2 flex items-baseline gap-2.5">
                    <span className="text-2xl font-bold text-[var(--ml-ink)]">
                      {data.counts.needs_increase}
                    </span>
                    {data.counts.needs_increase_overdue > 0 ? (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200">
                        {data.counts.needs_increase_overdue} {t("dashboardStatOverdue").toLowerCase()}
                      </span>
                    ) : null}
                  </div>
                </a>

                <a href="#missing-notice-date" className={statCardClass}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">
                    {t("dashboardStatMissingDate")}
                  </p>
                  <div className="mt-2 flex items-baseline gap-2.5">
                    <span className="text-2xl font-bold text-[var(--ml-ink)]">
                      {data.counts.missing_notice_date}
                    </span>
                  </div>
                </a>

                <a href="#tasks-section" className={statCardClass}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">
                    {t("dashboardStatOpenTasks")}
                  </p>
                  <div className="mt-2 flex items-baseline gap-2.5">
                    <span className="text-2xl font-bold text-[var(--ml-ink)]">
                      {data.counts.tasks_total}
                    </span>
                    {data.counts.tasks_overdue > 0 ? (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200">
                        {data.counts.tasks_overdue} {t("dashboardStatOverdue").toLowerCase()}
                      </span>
                    ) : null}
                  </div>
                </a>
              </>
            ) : (
              <>
                <div className={adminUi.cardPad}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">
                    {t("dashboardStatOpenTasks")}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-[var(--ml-ink)]">
                    {data.counts.tasks_total}
                  </p>
                </div>

                <div className={adminUi.cardPad}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">
                    {t("dashboardStatOverdue")}
                  </p>
                  <p
                    className={
                      "mt-2 text-2xl font-bold " +
                      (data.counts.tasks_overdue > 0
                        ? "text-red-700"
                        : "text-[var(--ml-ink)]")
                    }
                  >
                    {data.counts.tasks_overdue}
                  </p>
                </div>

                <div className={adminUi.cardPad}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">
                    {t("dashboardStatRenewals")}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-[var(--ml-ink)]">
                    {data.counts.tasks_by_type.renewal}
                  </p>
                </div>
              </>
            )}
          </div>

          {data.is_super_admin ? (
            <section id="needs-increase" className={adminUi.card}>
              <div className={headerRowClass}>
                <div>
                  <h2 className="text-base font-semibold text-[var(--ml-ink)]">
                    {t("dashboardNeedsIncreaseTitle")}
                    <span className="ml-2 rounded-full bg-[var(--ml-paper)] px-2 py-0.5 text-xs font-semibold text-[var(--ml-steel)]">
                      {data.needs_increase.length}
                    </span>
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--ml-steel)]">
                    {t("dashboardNeedsIncreaseHint")}
                  </p>
                </div>
                <Link href="/admin/renewals" className={adminUi.link}>
                  {t("dashboardAllRenewals")}
                </Link>
              </div>

              {data.needs_increase.length === 0 ? (
                <div className="px-5 py-6 text-sm text-[var(--ml-steel)]">
                  {t("dashboardNeedsIncreaseEmpty")}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className={adminUi.table}>
                    <thead>
                      <tr>
                        <th>{t("dashboardColBuilding")}</th>
                        <th>{t("dashboardColUnit")}</th>
                        <th>{t("dashboardColStatus")}</th>
                        <th>{t("dashboardColNoticeDate")}</th>
                        <th>{t("dashboardColLeaseEnd")}</th>
                        {data.show_rents ? (
                          <th>{t("dashboardColCurrentRent")}</th>
                        ) : null}
                        <th className="text-right">{t("dashboardColAction")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.needs_increase.map((item) => (
                        <tr key={item.id}>
                          <td className="font-medium text-[var(--ml-ink)]">
                            {item.building_name}
                          </td>
                          <td className="font-semibold text-[var(--ml-ink)]">
                            {item.unit_number}
                          </td>
                          <td className="text-xs text-[var(--ml-steel)]">
                            {statusLabel(item.status)}
                          </td>
                          <td>
                            <div className="flex flex-wrap items-center gap-2">
                              <span>
                                {formatShortDate(item.distribution_date, locale)}
                              </span>
                              {item.overdue ? (
                                <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-inset ring-red-200">
                                  {t("dashboardOverdueBadge")}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td>{formatShortDate(item.lease_end, locale)}</td>
                          {data.show_rents ? (
                            <td>{formatRenewalMoney(item.current_rent)}</td>
                          ) : null}
                          <td className="text-right">
                            <Link
                              href={"/admin/renewals?renewal=" + item.id}
                              className="inline-flex items-center rounded-md border border-[var(--ml-border)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ml-ink)] transition hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent)]"
                            >
                              {t("dashboardSetRent")}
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

          {data.is_super_admin ? (
            <section id="missing-notice-date" className={adminUi.card}>
              <div className={adminUi.cardHeader}>
                <h2 className="text-base font-semibold text-[var(--ml-ink)]">
                  {t("dashboardMissingDateTitle")}
                  <span className="ml-2 rounded-full bg-[var(--ml-paper)] px-2 py-0.5 text-xs font-semibold text-[var(--ml-steel)]">
                    {data.missing_notice_date.length}
                  </span>
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ml-steel)]">
                  {t("dashboardMissingDateHint")}
                </p>
              </div>

              {data.missing_notice_date.length === 0 ? (
                <div className="px-5 py-6 text-sm text-[var(--ml-steel)]">
                  {t("dashboardMissingDateEmpty")}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className={adminUi.table}>
                    <thead>
                      <tr>
                        <th>{t("dashboardColBuilding")}</th>
                        <th>{t("dashboardColUnit")}</th>
                        <th>{t("dashboardColLeaseEnd")}</th>
                        {data.show_rents ? (
                          <th>{t("dashboardColCurrentRent")}</th>
                        ) : null}
                        <th className="text-right">{t("dashboardColAction")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.missing_notice_date.map((item) => (
                        <tr key={item.id}>
                          <td className="font-medium text-[var(--ml-ink)]">
                            {item.building_name}
                          </td>
                          <td className="font-semibold text-[var(--ml-ink)]">
                            {item.unit_number}
                          </td>
                          <td>{formatShortDate(item.lease_end, locale)}</td>
                          {data.show_rents ? (
                            <td>{formatRenewalMoney(item.current_rent)}</td>
                          ) : null}
                          <td className="text-right">
                            <Link
                              href={"/admin/renewals?renewal=" + item.id}
                              className="inline-flex items-center rounded-md border border-[var(--ml-border)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ml-ink)] transition hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent)]"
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

          <section id="tasks-section" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className={adminUi.sectionTitle}>
                  {t("dashboardTasksTitle")}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ml-steel)]">
                  {t("dashboardTasksHint")}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedType("all")}
                  className={
                    selectedType === "all" ? adminUi.chipActive : adminUi.chip
                  }
                >
                  {t("dashboardFilterAll")} ({data.counts.tasks_total})
                </button>
                {TASK_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedType(cat)}
                    className={
                      selectedType === cat ? adminUi.chipActive : adminUi.chip
                    }
                  >
                    {categoryLabel(cat)} ({data.counts.tasks_by_type[cat]})
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {visibleCategories.map((cat) => {
                const items = data.tasks_by_type[cat] ?? [];
                return (
                  <div key={cat} className={adminUi.card}>
                    <div className={catHeaderClass}>
                      <h3 className="text-sm font-semibold text-[var(--ml-ink)]">
                        {categoryLabel(cat)}
                      </h3>
                      <span className="rounded-full bg-[var(--ml-paper)] px-2 py-0.5 text-xs font-semibold text-[var(--ml-steel)]">
                        {items.length}
                      </span>
                    </div>

                    {items.length === 0 ? (
                      <div className="px-5 py-6 text-sm text-[var(--ml-steel)]">
                        {t("dashboardEmptySection")}
                      </div>
                    ) : (
                      <ul className="divide-y divide-[var(--ml-border)]">
                        {items.map((task) => {
                          const dueLabel = formatAdminDateTime(
                            task.due_at,
                            locale
                          );
                          const place = task.building_name
                            ? task.building_name
                            : "#" + task.building_id;
                          const titleText =
                            task.task_type === LEAVING_FOLLOWUP_TASK
                              ? taskTypeLabel(task.task_type, locale)
                              : task.title || taskTypeLabel(task.task_type, locale);
                          return (
                            <li
                              key={task.id}
                              className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold text-[var(--ml-ink)]">
                                    {place}
                                    {task.unit_number ? " · " + task.unit_number : ""}
                                  </span>
                                  {taskTimingBadge(task)}
                                </div>
                                <p className="mt-1 text-xs text-[var(--ml-steel)]">
                                  {titleText}
                                  {dueLabel ? " · " + dueLabel : ""}
                                </p>
                                {task.task_type === LEAVING_FOLLOWUP_TASK &&
                                task.renewal_id != null ? (
                                  <LeavingFollowupActions
                                    renewalId={task.renewal_id}
                                    onSaved={() => void load(buildingId)}
                                  />
                                ) : null}
                              </div>

                              {data.is_super_admin && task.renewal_id != null ? (
                                <Link
                                  href={"/admin/renewals?renewal=" + task.renewal_id}
                                  className="shrink-0 self-start rounded-md border border-[var(--ml-border)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ml-ink)] transition hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent)] sm:self-center"
                                >
                                  {t("dashboardOpenRenewal")}
                                </Link>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <DashboardExtraSections sections={data.sections} />
        </>
      ) : null}
    </div>
  );
}
