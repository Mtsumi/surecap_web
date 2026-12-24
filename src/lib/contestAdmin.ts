import type {
  AdminUser,
  ContestLeaderboardRow,
  ContestMeTask,
  ContestScheduleTask,
  ContestStatus,
} from "./adminApi";
import { userRoles } from "./maintenanceAdmin";
import type { Locale } from "./i18n";

/** Contest window is Dec 21–25. API `day` is the Montreal calendar day (21–25). */
export const CONTEST_FIRST_CALENDAR_DAY = 21;
export const CONTEST_LAST_CALENDAR_DAY = 25;
export const CONTEST_DAY_COUNT = 5;

const CONTEST_STAFF_ROLES = new Set([
  "worker",
  "property_administrator",
  "janitor",
]);

export type ContestPhase = "before" | "running" | "ended";

export type ContestTaskGroup = {
  key: string;
  calendarDay: number | null;
  today: boolean;
  tasks: ContestScheduleTask[];
};

export function contestDayIndex(calendarDay: number | null | undefined): number | null {
  if (calendarDay == null) return null;
  if (
    calendarDay >= CONTEST_FIRST_CALENDAR_DAY &&
    calendarDay <= CONTEST_LAST_CALENDAR_DAY
  ) {
    return calendarDay - CONTEST_FIRST_CALENDAR_DAY + 1;
  }
  if (calendarDay >= 1 && calendarDay <= CONTEST_DAY_COUNT) return calendarDay;
  return null;
}

export function contestPhase(
  status: Pick<ContestStatus, "live" | "day" | "starts_at" | "ends_at">,
  now: Date = new Date()
): ContestPhase {
  if (status.live || status.day != null) return "running";
  const starts = status.starts_at ? new Date(status.starts_at) : null;
  const ends = status.ends_at ? new Date(status.ends_at) : null;
  if (starts && !Number.isNaN(starts.getTime()) && now.getTime() < starts.getTime()) {
    return "before";
  }
  if (ends && !Number.isNaN(ends.getTime()) && now.getTime() > ends.getTime()) {
    return "ended";
  }
  if (starts && !Number.isNaN(starts.getTime()) && now.getTime() >= starts.getTime()) {
    return "ended";
  }
  return "before";
}

export function isContestStaffParticipant(
  user: Pick<AdminUser, "active" | "maintenance_role" | "extra_maintenance_roles">
): boolean {
  if (!user.active) return false;
  return userRoles(user).some((role) => CONTEST_STAFF_ROLES.has(role));
}

function personSortName(row: { display_name: string | null; email: string }): string {
  return (row.display_name?.trim() || row.email).toLocaleLowerCase();
}

export function mergeLeaderboardWithParticipants(
  board: ContestLeaderboardRow[],
  users: AdminUser[]
): ContestLeaderboardRow[] {
  const byId = new Map<number, ContestLeaderboardRow>();
  for (const row of board) {
    byId.set(row.user_id, { ...row });
  }
  for (const user of users) {
    if (!isContestStaffParticipant(user) || byId.has(user.id)) continue;
    byId.set(user.id, {
      rank: 0,
      user_id: user.id,
      display_name: user.display_name,
      email: user.email,
      roles: userRoles(user),
      points: 0,
      entries: 0,
      last_activity: null,
    });
  }
  const rows = Array.from(byId.values());
  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const nameCmp = personSortName(a).localeCompare(personSortName(b));
    if (nameCmp !== 0) return nameCmp;
    return a.user_id - b.user_id;
  });
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

export function contestSummaryStats(rows: ContestLeaderboardRow[]): {
  participants: number;
  loggedIn: number;
  entries: number;
} {
  return {
    participants: rows.length,
    loggedIn: rows.filter((row) => Boolean(row.last_activity) || row.points > 0).length,
    entries: rows.reduce((sum, row) => sum + (row.entries || 0), 0),
  };
}

export function groupContestTasksByDay(
  tasks: ContestScheduleTask[],
  todayCalendarDay: number | null
): ContestTaskGroup[] {
  const days = [
    CONTEST_FIRST_CALENDAR_DAY,
    CONTEST_FIRST_CALENDAR_DAY + 1,
    CONTEST_FIRST_CALENDAR_DAY + 2,
    CONTEST_FIRST_CALENDAR_DAY + 3,
    CONTEST_LAST_CALENDAR_DAY,
  ];
  return [
    ...days.map((day) => ({
      key: `day-${day}`,
      calendarDay: day,
      today: todayCalendarDay === day,
      tasks: tasks.filter((task) => task.unlock_day === day),
    })),
    {
      key: "anytime",
      calendarDay: null,
      today: false,
      tasks: tasks.filter((task) => task.unlock_day == null),
    },
  ];
}

export function contestTaskDone(task: Pick<ContestMeTask, "done_today" | "cap">): boolean {
  return task.done_today >= task.cap && task.cap > 0;
}

export function unlockedContestTasks(tasks: ContestMeTask[] | null | undefined): ContestMeTask[] {
  return (tasks ?? []).filter((task) => task.unlocked);
}

export function formatContestCalendarDay(day: number, locale: Locale): string {
  const date = new Date(Date.UTC(2026, 11, day, 17, 0, 0));
  return date.toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  });
}

export function sortFeedbackNewestFirst<T extends { created_at: string; id: number }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const delta = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    if (delta !== 0) return delta;
    return b.id - a.id;
  });
}
