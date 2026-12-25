import { describe, expect, it } from "vitest";
import type { AdminUser, ContestDraw, ContestStatus } from "./adminApi";
import { ContestEndedError } from "./adminFetchError";
import { contestNavVisible } from "./maintenanceAdmin";
import {
  contestDrawNotice,
  resolveContestUiState,
} from "./contestVisibility";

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
  contest_enabled: true,
  ...over,
});

const status = (over: Partial<ContestStatus> = {}): ContestStatus => ({
  enabled: true,
  live: false,
  day: null,
  starts_at: null,
  ends_at: null,
  tasks: [],
  draw: null,
  ...over,
});

const draw = (over: Partial<ContestDraw> = {}): ContestDraw => ({
  seed: "s",
  winner_user_id: 9,
  winner_email: "winner@example.com",
  winner_display_name: "Winner",
  drawn_at: "2026-12-26T00:00:00-05:00",
  already_drawn: true,
  entries_snapshot: [],
  ...over,
});

describe("contestNavVisible", () => {
  it("hides contest nav when contest_visible is false", () => {
    expect(
      contestNavVisible(user({ contest_enabled: true, contest_visible: false }))
    ).toBe(false);
  });

  it("keeps contest nav when contest_visible is omitted and the contest is on", () => {
    expect(contestNavVisible(user({ contest_enabled: true }))).toBe(true);
  });
});

describe("resolveContestUiState", () => {
  it("hides surfaces when /admin/auth/me says contest_visible is false", async () => {
    const result = await resolveContestUiState(
      user({ contest_visible: false }),
      { getStatus: async () => status({ contest_visible: false, draw: draw() }) }
    );
    expect(result.surfacesVisible).toBe(false);
    expect(result.draw).toBeNull();
  });

  it("lets a super admin keep the draw after contest_visible is false", async () => {
    const stored = draw();
    const result = await resolveContestUiState(
      user({ is_super_admin: true, contest_visible: false }),
      { getStatus: async () => status({ contest_visible: false, draw: stored }) }
    );
    expect(result.surfacesVisible).toBe(false);
    expect(result.draw).toEqual(stored);
  });

  it("hides surfaces when contest status returns 410 contest_ended", async () => {
    const result = await resolveContestUiState(user({ contest_visible: true }), {
      getStatus: async () => {
        throw new ContestEndedError();
      },
    });
    expect(result.surfacesVisible).toBe(false);
  });

  it("keeps surfaces when the contest is still visible", async () => {
    const result = await resolveContestUiState(user({ contest_visible: true }), {
      getStatus: async () => status({ contest_visible: true, live: true }),
    });
    expect(result.surfacesVisible).toBe(true);
  });

  it("hides surfaces when /contest/me says contest_visible is false", async () => {
    const result = await resolveContestUiState(user({ contest_visible: true }), {
      getMe: async () => ({
        enabled: false,
        contest_visible: false,
        day: null,
        points: 0,
        entries: 0,
        draw_eligible: false,
        day_complete: false,
        my_tasks: [],
      }),
      getStatus: async () => status({ contest_visible: false }),
    });
    expect(result.surfacesVisible).toBe(false);
  });
});

describe("contestDrawNotice", () => {
  it("formats the winner line", () => {
    expect(
      contestDrawNotice(draw(), {
        winner: "Winner: {name}",
        none: "No winner",
      })
    ).toBe("Winner: Winner");
  });
});
