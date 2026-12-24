import { describe, expect, it } from "vitest";
import type { AdminUser, ContestLeaderboardRow, ContestScheduleTask } from "./adminApi";
import {
  contestDayIndex,
  contestPhase,
  contestSummaryStats,
  contestTaskDone,
  formatContestCalendarDay,
  groupContestTasksByDay,
  isContestStaffParticipant,
  mergeLeaderboardWithParticipants,
  sortFeedbackNewestFirst,
  unlockedContestTasks,
} from "./contestAdmin";

const user = (over: Partial<AdminUser>): AdminUser => ({
  id: 1,
  email: "a@example.com",
  display_name: null,
  is_super_admin: false,
  active: true,
  must_change_password: false,
  maintenance_role: "worker",
  janitor_building_ids: null,
  extra_maintenance_roles: null,
  login_emails: null,
  created_at: "",
  updated_at: "",
  ...over,
});

const row = (over: Partial<ContestLeaderboardRow>): ContestLeaderboardRow => ({
  rank: 1,
  user_id: 1,
  display_name: "Ada",
  email: "ada@example.com",
  roles: ["worker"],
  points: 20,
  entries: 20,
  last_activity: "2026-12-21T15:00:00.000Z",
  ...over,
});

const task = (over: Partial<ContestScheduleTask>): ContestScheduleTask => ({
  key: "first_login",
  unlock_day: 21,
  contest_roles: ["worker"],
  points: 20,
  cap: 1,
  title_fr: "Premiere connexion",
  title_en: "First login",
  instructions_fr: "",
  instructions_en: "",
  ...over,
});

describe("contestDayIndex", () => {
  it("maps Dec 21-25 to day 1-5", () => {
    expect(contestDayIndex(21)).toBe(1);
    expect(contestDayIndex(25)).toBe(5);
  });

  it("returns null outside the contest window", () => {
    expect(contestDayIndex(null)).toBeNull();
    expect(contestDayIndex(20)).toBeNull();
  });
});

describe("contestPhase", () => {
  const window = {
    live: false,
    day: null,
    starts_at: "2026-12-21T00:00:00-05:00",
    ends_at: "2026-12-25T23:59:59-05:00",
  };

  it("detects before, running, and ended", () => {
    expect(contestPhase(window, new Date("2026-12-20T12:00:00-05:00"))).toBe("before");
    expect(
      contestPhase({ ...window, live: true, day: 21 }, new Date("2026-12-21T10:00:00-05:00"))
    ).toBe("running");
    expect(contestPhase(window, new Date("2026-12-26T00:00:00-05:00"))).toBe("ended");
  });
});

describe("mergeLeaderboardWithParticipants", () => {
  it("adds active staff with 0 points and re-ranks", () => {
    const merged = mergeLeaderboardWithParticipants(
      [row({ user_id: 2, display_name: "Bea", points: 10, entries: 10 })],
      [
        user({ id: 2, display_name: "Bea", email: "bea@example.com" }),
        user({ id: 3, display_name: "Cara", email: "cara@example.com", maintenance_role: "janitor" }),
        user({ id: 4, display_name: "Idle", maintenance_role: "staff" }),
        user({ id: 5, display_name: "Off", active: false }),
      ]
    );
    expect(merged.map((item) => item.user_id)).toEqual([2, 3]);
    expect(merged[1]).toMatchObject({ rank: 2, points: 0, entries: 0, last_activity: null });
  });
});

describe("contestSummaryStats", () => {
  it("counts participants, logins, and draw entries", () => {
    expect(
      contestSummaryStats([
        row({ user_id: 1, points: 20, entries: 20 }),
        row({
          user_id: 2,
          points: 0,
          entries: 0,
          last_activity: null,
        }),
      ])
    ).toEqual({ participants: 2, loggedIn: 1, entries: 20 });
  });
});

describe("groupContestTasksByDay", () => {
  it("always returns Dec 21-25 plus Anytime and marks today", () => {
    const groups = groupContestTasksByDay(
      [task({ unlock_day: 21 }), task({ key: "feedback_sent", unlock_day: null })],
      21
    );
    expect(groups.map((group) => group.key)).toEqual([
      "day-21",
      "day-22",
      "day-23",
      "day-24",
      "day-25",
      "anytime",
    ]);
    expect(groups[0].today).toBe(true);
    expect(groups[0].tasks).toHaveLength(1);
    expect(groups[5].tasks).toHaveLength(1);
  });
});

describe("formatContestCalendarDay", () => {
  it("formats short month labels in FR and EN", () => {
    expect(formatContestCalendarDay(21, "en")).toMatch(/21/);
    expect(formatContestCalendarDay(21, "fr")).toMatch(/21/);
  });
});

describe("sortFeedbackNewestFirst", () => {
  it("puts the newest message first", () => {
    const sorted = sortFeedbackNewestFirst([
      { id: 1, created_at: "2026-12-21T10:00:00.000Z" },
      { id: 2, created_at: "2026-12-22T10:00:00.000Z" },
    ]);
    expect(sorted.map((item) => item.id)).toEqual([2, 1]);
  });
});

describe("unlockedContestTasks", () => {
  it("keeps only unlocked tasks and treats cap progress as done", () => {
    const tasks = [
      {
        key: "first_login",
        title_fr: "Connexion",
        title_en: "Login",
        instructions_fr: "",
        instructions_en: "",
        points: 20,
        cap: 1,
        done_today: 1,
        unlocked: true,
      },
      {
        key: "repair_logged",
        title_fr: "Reparation",
        title_en: "Repair",
        instructions_fr: "",
        instructions_en: "",
        points: 10,
        cap: 2,
        done_today: 1,
        unlocked: false,
      },
    ];
    expect(unlockedContestTasks(tasks).map((task) => task.key)).toEqual(["first_login"]);
    expect(contestTaskDone(tasks[0])).toBe(true);
    expect(contestTaskDone(tasks[1])).toBe(false);
  });
});

describe("isContestStaffParticipant", () => {
  it("includes workers and janitors, not staff-only accounts", () => {
    expect(isContestStaffParticipant(user({ maintenance_role: "worker" }))).toBe(true);
    expect(isContestStaffParticipant(user({ maintenance_role: "property_administrator" }))).toBe(
      true
    );
    expect(isContestStaffParticipant(user({ maintenance_role: "staff" }))).toBe(false);
  });
});
