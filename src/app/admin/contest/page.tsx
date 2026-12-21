"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  adminMe,
  getContestFeedback,
  getContestLeaderboard,
  getContestStatus,
  getContestUserEvents,
  listAdminUsers,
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
import {
  contestDayIndex,
  contestPhase,
  contestSummaryStats,
  formatContestCalendarDay,
  groupContestTasksByDay,
  mergeLeaderboardWithParticipants,
  sortFeedbackNewestFirst,
} from "@/lib/contestAdmin";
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

function headerSubtitle(
  status: ContestStatus,
  draw: ContestDraw | null,
  t: (key: AdminMessageKey) => string
): string {
  const phase = contestPhase(status);
  if (draw?.winner_user_id) {
    return t("contestSubtitleDrawn").replace("{name}", winnerName(draw));
  }
  if (draw && !draw.winner_user_id) {
    return t("contestDrawNone");
  }
  if (phase === "running") {
    const day = contestDayIndex(status.day) ?? 1;
    return t("contestSubtitleRunning").replace("{day}", String(day));
  }
  if (phase === "ended") return t("contestSubtitleEnded");
  if (phase === "before") return t("contestSubtitleBefore");
  return t("contestSubtitle");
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
          <button type="button" className={adminUi.btnPrimary} onClick={onConfirm} disabled={busy}>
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
}: {
  task: ContestScheduleTask;
  locale: Locale;
  t: (key: AdminMessageKey) => string;
}) {
  const title = locale === "fr" ? task.title_fr : task.title_en;
  const instructions = locale === "fr" ? task.instructions_fr : task.instructions_en;
  return (
    <article className="rounded-lg border border-[var(--ml-line)] bg-[var(--ml-card)] px-3 py-3">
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

function HistoryPanel({
  person,
  events,
  loading,
  locale,
  t,
  onClose,
}: {
  person: ContestLeaderboardRow;
  events: ContestEvent[] | undefined;
  loading: boolean;
  locale: Locale;
  t: (key: AdminMessageKey) => string;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contest-history-title"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col bg-[var(--ml-card)] shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--ml-line)] px-4 py-3 sm:px-5">
          <div>
            <h2 id="contest-history-title" className="text-lg font-semibold text-[var(--ml-ink)]">
              {t("contestHistoryFor").replace("{name}", personName(person))}
            </h2>
            <p className="mt-1 text-sm text-[var(--ml-steel)]">{t("contestHistoryHint")}</p>
          </div>
          <button type="button" className={adminUi.btnSecondary} onClick={onClose}>
            {t("contestHistoryClose")}
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {loading && !events ? (
            <p className="text-sm text-[var(--ml-steel)]">{t("loading")}</p>
          ) : !events?.length ? (
            <p className={adminUi.empty}>{t("contestHistoryEmpty")}</p>
          ) : (
            <div className={adminUi.tableWrap}>
              <table className={adminUi.table}>
                <thead>
                  <tr>
                    <th>{t("contestHistoryAction")}</th>
                    <th>{t("contestHistoryWhen")}</th>
                    <th>{t("contestHistoryPoints")}</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr key={event.id}>
                      <td>
                        <span className="font-medium">{actionLabel(event.action, t)}</span>
                        {event.message ? (
                          <span className="mt-0.5 block text-xs text-[var(--ml-steel)]">
                            {event.message}
                          </span>
                        ) : null}
                      </td>
                      <td>{formatAdminDateTime(event.created_at, locale) || "—"}</td>
                      <td>+{event.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </aside>
    </div>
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
  const [selectedId, setSelectedId] = useState<number | null>(null);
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
      let staff: AdminUser[] = [];
      if (user.is_super_admin) {
        try {
          staff = await listAdminUsers();
        } catch {
          staff = [];
        }
      }
      setStatus(statusPayload);
      setLeaderboard(mergeLeaderboardWithParticipants(board, staff));
      setFeedback(sortFeedbackNewestFirst(notes));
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

  useEffect(() => {
    if (selectedId == null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId]);

  const openHistory = async (userId: number) => {
    setSelectedId(userId);
    if (eventsByUser[userId]) return;
    setEventsLoading(true);
    try {
      const events = await getContestUserEvents(userId);
      setEventsByUser((current) => ({ ...current, [userId]: events }));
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

  const stats = useMemo(() => contestSummaryStats(leaderboard), [leaderboard]);
  const anyoneHasPoints = leaderboard.some((row) => row.points > 0);
  const selectedPerson = leaderboard.find((row) => row.user_id === selectedId) ?? null;
  const phase = status ? contestPhase(status) : "before";
  const scheduleGroups = useMemo(
    () => groupContestTasksByDay(status?.tasks ?? [], status?.day ?? null),
    [status]
  );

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
      <div>
        <h1 className={adminUi.pageTitle}>{t("contestTitle")}</h1>
        <p className={adminUi.pageSubtitle}>
          {status ? headerSubtitle(status, draw, t) : t("contestSubtitle")}
        </p>
      </div>

      {error ? <p className={`${adminUi.alertError} mt-4`}>{error}</p> : null}

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { label: t("contestStatParticipants"), value: stats.participants },
          { label: t("contestStatLoggedIn"), value: stats.loggedIn },
          { label: t("contestStatEntries"), value: stats.entries },
        ].map((stat) => (
          <div key={stat.label} className={adminUi.cardPad}>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ml-steel)]">
              {stat.label}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--ml-ink)]">{stat.value}</p>
          </div>
        ))}
      </section>

      <section className={adminUi.sectionGap}>
        <div>
          <h2 className={adminUi.sectionTitle}>{t("contestLeaderboard")}</h2>
          <p className="mt-1 text-sm text-[var(--ml-steel)]">{t("contestLeaderboardHint")}</p>
        </div>
        {leaderboard.length === 0 ? (
          <p className={adminUi.empty}>{t("contestLeaderboardEmpty")}</p>
        ) : (
          <>
            {!anyoneHasPoints ? (
              <p className={adminUi.empty}>{t("contestPointsEmpty")}</p>
            ) : null}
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
                  {leaderboard.map((row) => (
                    <tr
                      key={row.user_id}
                      className="cursor-pointer"
                      tabIndex={0}
                      onClick={() => void openHistory(row.user_id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          void openHistory(row.user_id);
                        }
                      }}
                    >
                      <td>{row.rank}</td>
                      <td>
                        <span className="font-medium text-[var(--ml-ink)]">{personName(row)}</span>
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
                      <td>
                        {formatAdminDateTime(row.last_activity, locale) || t("contestNotYet")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className={adminUi.sectionGap}>
        <h2 className={adminUi.sectionTitle}>{t("contestSchedule")}</h2>
        <div className="space-y-4">
          {scheduleGroups.map((group) => {
            const heading =
              group.calendarDay == null
                ? t("contestAnytime")
                : formatContestCalendarDay(group.calendarDay, locale);
            return (
              <div
                key={group.key}
                className={`rounded-xl border px-3 py-3 sm:px-4 ${
                  group.today
                    ? "border-[var(--ml-ink)] bg-[var(--ml-paper)]"
                    : "border-[var(--ml-line)] bg-[var(--ml-card)]"
                }`}
              >
                <div className="mb-3 flex flex-wrap items-baseline gap-2">
                  <h3 className="text-sm font-bold text-[var(--ml-ink)]">{heading}</h3>
                  {group.today ? (
                    <span className={adminUi.chipActive}>{t("contestToday")}</span>
                  ) : null}
                </div>
                {group.tasks.length === 0 ? (
                  <p className={adminUi.empty}>{t("contestTasksEmpty")}</p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {group.tasks.map((task) => (
                      <TaskCard key={task.key} task={task} locale={locale} t={t} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className={adminUi.sectionGap}>
        <div>
          <h2 className={adminUi.sectionTitle}>{t("contestFeedback")}</h2>
          <p className="mt-1 text-sm text-[var(--ml-steel)]">{t("contestFeedbackHint")}</p>
        </div>
        {feedback.length === 0 ? (
          <p className={adminUi.empty}>{t("contestFeedbackEmpty")}</p>
        ) : (
          <ul className={adminUi.list}>
            {feedback.map((item) => (
              <li key={item.id} className="space-y-1">
                <p className="font-semibold text-[var(--ml-ink)]">{personName(item)}</p>
                <p className="text-xs text-[var(--ml-steel)]">
                  {formatAdminDateTime(item.created_at, locale) || t("contestNotYet")}
                </p>
                <p className="whitespace-pre-wrap text-sm text-[var(--ml-ink)]">{item.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={adminUi.sectionGap}>
        <h2 className={adminUi.sectionTitle}>{t("contestWinner")}</h2>
        {draw ? (
          <div className={adminUi.cardPad}>
            <p className="text-sm text-[var(--ml-ink)]">
              {draw.winner_user_id
                ? t("contestDrawWinner").replace("{name}", winnerName(draw))
                : t("contestDrawNone")}
            </p>
            {draw.drawn_at ? (
              <p className="mt-1 text-sm text-[var(--ml-steel)]">
                {t("contestDrawDate").replace(
                  "{when}",
                  formatAdminDateTime(draw.drawn_at, locale) || draw.drawn_at
                )}
              </p>
            ) : null}
          </div>
        ) : phase === "ended" ? (
          <div className={adminUi.cardPad}>
            <p className="text-sm text-[var(--ml-ink)]">{t("contestWinnerReady")}</p>
            {me?.is_super_admin ? (
              <button
                type="button"
                className={`${adminUi.btnPrimary} mt-4`}
                onClick={() => {
                  setDrawError(null);
                  setConfirmOpen(true);
                }}
              >
                {t("contestRunDraw")}
              </button>
            ) : null}
          </div>
        ) : (
          <p className={adminUi.empty}>{t("contestWinnerPending")}</p>
        )}
      </section>

      {selectedPerson ? (
        <HistoryPanel
          person={selectedPerson}
          events={eventsByUser[selectedPerson.user_id]}
          loading={eventsLoading}
          locale={locale}
          t={t}
          onClose={() => setSelectedId(null)}
        />
      ) : null}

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
