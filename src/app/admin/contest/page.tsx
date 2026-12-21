"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  adminMe,
  getContestFeedback,
  getContestLeaderboard,
  getContestStatus,
  getContestUserEvents,
  runContestDraw,
} from "@/lib/adminApi";
import type {
  AdminUser,
  ContestDraw,
  ContestEvent,
  ContestFeedbackItem,
  ContestLeaderboardRow,
  ContestScheduleTask,
  ContestStatus,
} from "@/lib/adminApi";
import { useAdminLocaleContext } from "../AdminLocaleContext";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { formatAdminDateTime } from "@/lib/adminDateTime";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { canAccessApplications, maintenanceRoleLabel } from "@/lib/maintenanceAdmin";
import type { Locale } from "@/lib/i18n";

const ACTION_KEYS: Record<string, AdminMessageKey> = {
  first_login: "contestActionFirstLogin",
  repair_logged: "contestActionRepairLogged",
  receipt_uploaded: "contestActionReceiptUploaded",
  unit_media_uploaded: "contestActionUnitMediaUploaded",
  repair_claimed: "contestActionRepairClaimed",
  application_action: "contestActionApplicationAction",
  visit_rescheduled: "contestActionVisitRescheduled",
  listing_link_shared: "contestActionListingLinkShared",
  ticket_closed: "contestActionTicketClosed",
  feedback_sent: "contestActionFeedbackSent",
};

const CONTEST_ROLE_KEYS: Record<string, AdminMessageKey> = {
  worker: "contestRoleWorker",
  janitor: "contestRoleJanitor",
  building_admin: "contestRoleBuildingAdmin",
};

function personName(row: { display_name: string | null; email: string }): string {
  return row.display_name?.trim() || row.email;
}

function actionLabel(action: string, t: (key: AdminMessageKey) => string): string {
  const key = ACTION_KEYS[action];
  return key ? t(key) : action.replaceAll("_", " ");
}

function contestRoleLabel(role: string, t: (key: AdminMessageKey) => string): string {
  const key = CONTEST_ROLE_KEYS[role];
  return key ? t(key) : role.replaceAll("_", " ");
}

function staffRoleLabel(role: string, locale: Locale): string {
  return maintenanceRoleLabel(role, locale);
}

function winnerName(draw: ContestDraw): string {
  return draw.winner_display_name?.trim() || draw.winner_email || "—";
}

function DrawConfirmDialog({
  t,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  t: (key: AdminMessageKey) => string;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contest-draw-title"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-lg flex-col bg-[var(--ml-card)] shadow-xl sm:rounded-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="border-b border-[var(--ml-line)] px-4 py-3 sm:px-5">
          <h2 id="contest-draw-title" className="text-lg font-semibold text-[var(--ml-ink)]">
            {t("contestRunDrawConfirmTitle")}
          </h2>
        </div>
        <div className="px-4 py-4 sm:px-5">
          {error ? <p className={`${adminUi.alertError} mb-4`}>{error}</p> : null}
          <p className="text-sm text-[var(--ml-ink)]">{t("contestRunDrawConfirm")}</p>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-[var(--ml-line)] px-4 py-3 sm:flex-row sm:justify-end sm:px-5">
          <button type="button" className={adminUi.btnSecondary} onClick={onClose} disabled={busy}>
            {t("contestCancel")}
          </button>
          <button
            type="button"
            className={adminUi.btnPrimary}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? t("loading") : t("contestRunDrawConfirmBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}

function TaskCard({
  task,
  locale,
  t,
  highlight,
}: {
  task: ContestScheduleTask;
  locale: Locale;
  t: (key: AdminMessageKey) => string;
  highlight?: boolean;
}) {
  const title = locale === "fr" ? task.title_fr : task.title_en;
  const instructions = locale === "fr" ? task.instructions_fr : task.instructions_en;
  return (
    <article
      className={`rounded-lg border px-3 py-3 ${
        highlight
          ? "border-[var(--ml-ink)] bg-[var(--ml-paper)]"
          : "border-[var(--ml-line)] bg-[var(--ml-card)]"
      }`}
    >
      <p className="font-semibold text-[var(--ml-ink)]">{title}</p>
      <p className="mt-1 text-xs text-[var(--ml-steel)]">
        {t("contestTaskPoints")
          .replace("{points}", String(task.points))
          .replace("{cap}", String(task.cap))}
        {task.contest_roles.length
          ? ` · ${task.contest_roles.map((role) => contestRoleLabel(role, t)).join(", ")}`
          : ""}
      </p>
      <p className="mt-2 whitespace-pre-line text-sm text-[var(--ml-steel)]">{instructions}</p>
    </article>
  );
}

export default function ContestAdminPage() {
  const { t, locale } = useAdminLocaleContext();
  const [me, setMe] = useState<AdminUser | null>(null);
  const [status, setStatus] = useState<ContestStatus | null>(null);
  const [leaderboard, setLeaderboard] = useState<ContestLeaderboardRow[]>([]);
  const [feedback, setFeedback] = useState<ContestFeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [eventsByUser, setEventsByUser] = useState<Record<number, ContestEvent[]>>({});
  const [eventsLoading, setEventsLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [drawBusy, setDrawBusy] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [draw, setDraw] = useState<ContestDraw | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const user = await adminMe();
      setMe(user);
      if (!canAccessApplications(user)) {
        setStatus(null);
        setLeaderboard([]);
        setFeedback([]);
        return;
      }
      const [statusPayload, board, notes] = await Promise.all([
        getContestStatus(),
        getContestLeaderboard(),
        getContestFeedback(),
      ]);
      setStatus(statusPayload);
      setLeaderboard(board);
      setFeedback(notes);
      setDraw(statusPayload.draw);
    } catch (cause) {
      setError(formatAdminFetchError(cause, locale, t("contestError")));
    } finally {
      setLoading(false);
    }
  }, [locale, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const openHistory = async (userId: number) => {
    const next = expandedId === userId ? null : userId;
    setExpandedId(next);
    if (next == null || eventsByUser[next]) return;
    setEventsLoading(true);
    try {
      const events = await getContestUserEvents(next);
      setEventsByUser((current) => ({ ...current, [next]: events }));
    } catch (cause) {
      setError(formatAdminFetchError(cause, locale, t("contestError")));
    } finally {
      setEventsLoading(false);
    }
  };

  const onRunDraw = async () => {
    if (drawBusy) return;
    setDrawBusy(true);
    setDrawError(null);
    try {
      const result = await runContestDraw();
      setDraw(result);
      setConfirmOpen(false);
    } catch (cause) {
      setDrawError(formatAdminFetchError(cause, locale, t("contestDrawError")));
    } finally {
      setDrawBusy(false);
    }
  };

  const todayTasks = useMemo(() => {
    if (!status?.tasks) return [];
    if (status.day == null) {
      return status.tasks.filter((task) => task.unlock_day == null);
    }
    return status.tasks.filter(
      (task) => task.unlock_day === status.day || task.unlock_day == null
    );
  }, [status]);

  const scheduleGroups = useMemo(() => {
    const tasks = status?.tasks ?? [];
    const days = Array.from(
      new Set(tasks.map((task) => task.unlock_day).filter((day): day is number => day != null))
    ).sort((a, b) => a - b);
    return [
      ...days.map((day) => ({
        key: `day-${day}`,
        label: t("contestDayLabel").replace("{day}", String(day)),
        tasks: tasks.filter((task) => task.unlock_day === day),
        today: status?.day === day,
      })),
      {
        key: "anytime",
        label: t("contestAnytime"),
        tasks: tasks.filter((task) => task.unlock_day == null),
        today: Boolean(status?.live),
      },
    ];
  }, [status, t]);

  if (loading) {
    return <p className={adminUi.empty}>{t("contestLoading")}</p>;
  }

  if (me && !canAccessApplications(me)) {
    return <p className={adminUi.alertError}>{t("contestAccessDenied")}</p>;
  }

  if (error && !status) {
    return <p className={adminUi.alertError}>{error}</p>;
  }

  if (status && !status.enabled) {
    return (
      <>
        <h1 className={adminUi.pageTitle}>{t("contestTitle")}</h1>
        <p className={`${adminUi.alertWarn} mt-4`}>{t("contestDisabled")}</p>
      </>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className={adminUi.pageTitle}>{t("contestTitle")}</h1>
          <p className={adminUi.pageSubtitle}>
            {status?.day
              ? t("contestSubtitleDay").replace("{day}", String(status.day))
              : t("contestSubtitle")}
          </p>
        </div>
        {me?.is_super_admin ? (
          <button
            type="button"
            className={adminUi.btnPrimary}
            onClick={() => {
              setDrawError(null);
              setConfirmOpen(true);
            }}
            disabled={Boolean(draw)}
          >
            {t("contestRunDraw")}
          </button>
        ) : null}
      </div>

      {error ? <p className={`${adminUi.alertError} mt-4`}>{error}</p> : null}

      {draw ? (
        <p className={`${adminUi.alertSuccess} mt-4`}>
          {draw.winner_user_id
            ? t("contestDrawWinner").replace("{name}", winnerName(draw))
            : t("contestDrawNone")}
          {draw.already_drawn ? ` · ${t("contestDrawAlready")}` : ""}
        </p>
      ) : null}

      <section className={adminUi.sectionGap}>
        <h2 className={adminUi.sectionTitle}>{t("contestLeaderboard")}</h2>
        {leaderboard.length === 0 ? (
          <p className={adminUi.empty}>{t("contestLeaderboardEmpty")}</p>
        ) : (
          <div className={adminUi.tableWrap}>
            <table className={adminUi.table}>
              <thead>
                <tr>
                  <th>{t("contestRank")}</th>
                  <th>{t("contestName")}</th>
                  <th>{t("contestRoles")}</th>
                  <th>{t("contestPoints")}</th>
                  <th>{t("contestEntries")}</th>
                  <th>{t("contestLastActivity")}</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((row) => {
                  const open = expandedId === row.user_id;
                  const events = eventsByUser[row.user_id];
                  return (
                    <Fragment key={row.user_id}>
                      <tr
                        className="cursor-pointer"
                        onClick={() => void openHistory(row.user_id)}
                      >
                        <td>{row.rank}</td>
                        <td>
                          <span className="font-medium text-[var(--ml-ink)]">
                            {personName(row)}
                          </span>
                          {row.display_name ? (
                            <span className="mt-0.5 block text-xs text-[var(--ml-steel)]">
                              {row.email}
                            </span>
                          ) : null}
                        </td>
                        <td>
                          {row.roles.length
                            ? row.roles.map((role) => staffRoleLabel(role, locale)).join(", ")
                            : "—"}
                        </td>
                        <td>{row.points}</td>
                        <td>{row.entries}</td>
                        <td>{formatAdminDateTime(row.last_activity, locale) || "—"}</td>
                      </tr>
                      {open ? (
                        <tr>
                          <td colSpan={6}>
                            <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--ml-steel)]">
                              {t("contestHistory")}
                            </p>
                            {eventsLoading && !events ? (
                              <p className="mt-2 text-sm text-[var(--ml-steel)]">{t("loading")}</p>
                            ) : !events?.length ? (
                              <p className="mt-2 text-sm text-[var(--ml-steel)]">
                                {t("contestHistoryEmpty")}
                              </p>
                            ) : (
                              <ul className="mt-2 space-y-2">
                                {events.map((event) => (
                                  <li key={event.id} className="text-sm text-[var(--ml-ink)]">
                                    <span className="font-medium">
                                      {actionLabel(event.action, t)}
                                    </span>
                                    {` · +${event.points} · ${
                                      formatAdminDateTime(event.created_at, locale) || "—"
                                    }`}
                                    {event.message ? (
                                      <span className="mt-0.5 block text-[var(--ml-steel)]">
                                        {event.message}
                                      </span>
                                    ) : null}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={adminUi.sectionGap}>
        <h2 className={adminUi.sectionTitle}>{t("contestTodayTasks")}</h2>
        {todayTasks.length === 0 ? (
          <p className={adminUi.empty}>{t("contestNoTodayTasks")}</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {todayTasks.map((task) => (
              <TaskCard key={task.key} task={task} locale={locale} t={t} highlight />
            ))}
          </div>
        )}
      </section>

      <section className={adminUi.sectionGap}>
        <h2 className={adminUi.sectionTitle}>{t("contestSchedule")}</h2>
        <div className="space-y-6">
          {scheduleGroups.map((group) =>
            group.tasks.length ? (
              <div key={group.key}>
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[var(--ml-steel)]">
                  {group.label}
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {group.tasks.map((task) => (
                    <TaskCard
                      key={task.key}
                      task={task}
                      locale={locale}
                      t={t}
                      highlight={group.today}
                    />
                  ))}
                </div>
              </div>
            ) : null
          )}
        </div>
      </section>

      <section className={adminUi.sectionGap}>
        <h2 className={adminUi.sectionTitle}>{t("contestFeedback")}</h2>
        {feedback.length === 0 ? (
          <p className={adminUi.empty}>{t("contestFeedbackEmpty")}</p>
        ) : (
          <ul className={adminUi.list}>
            {feedback.map((item) => (
              <li key={item.id} className="space-y-1">
                <p className="font-semibold text-[var(--ml-ink)]">{personName(item)}</p>
                <p className="text-xs text-[var(--ml-steel)]">
                  {item.email}
                  {formatAdminDateTime(item.created_at, locale)
                    ? ` · ${formatAdminDateTime(item.created_at, locale)}`
                    : ""}
                </p>
                <p className="whitespace-pre-wrap text-sm text-[var(--ml-ink)]">{item.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {confirmOpen ? (
        <DrawConfirmDialog
          t={t}
          busy={drawBusy}
          error={drawError}
          onClose={() => {
            if (!drawBusy) setConfirmOpen(false);
          }}
          onConfirm={() => void onRunDraw()}
        />
      ) : null}
    </>
  );
}
