import type { AdminUser, ContestDraw, ContestMe, ContestStatus } from "./adminApi";
import { isContestEndedError } from "./adminFetchError";
import { contestNavVisible } from "./maintenanceAdmin";

export type ContestUiState = {
  surfacesVisible: boolean;
  draw: ContestDraw | null;
};

export async function resolveContestUiState(
  user: AdminUser,
  deps: {
    getStatus: () => Promise<ContestStatus>;
    getMe?: () => Promise<ContestMe>;
  }
): Promise<ContestUiState> {
  if (!user.active) return { surfacesVisible: false, draw: null };

  if (user.contest_visible === false) {
    return {
      surfacesVisible: false,
      draw: user.is_super_admin ? await readSuperAdminDraw(deps.getStatus) : null,
    };
  }

  if (!contestNavVisible(user) && user.contest_visible !== true) {
    return { surfacesVisible: false, draw: null };
  }

  if (!user.contest_enabled && user.contest_visible === true) {
    return { surfacesVisible: false, draw: null };
  }

  if (deps.getMe) {
    try {
      const me = await deps.getMe();
      if (me.contest_visible === false) {
        return {
          surfacesVisible: false,
          draw: user.is_super_admin ? await readSuperAdminDraw(deps.getStatus) : null,
        };
      }
    } catch (error) {
      if (isContestEndedError(error)) {
        return { surfacesVisible: false, draw: null };
      }
    }
  }

  try {
    const status = await deps.getStatus();
    if (status.contest_visible === false) {
      return {
        surfacesVisible: false,
        draw: user.is_super_admin ? status.draw : null,
      };
    }
    return { surfacesVisible: contestNavVisible(user), draw: null };
  } catch (error) {
    if (isContestEndedError(error)) {
      return { surfacesVisible: false, draw: null };
    }
    return { surfacesVisible: contestNavVisible(user), draw: null };
  }
}

async function readSuperAdminDraw(
  getStatus: () => Promise<ContestStatus>
): Promise<ContestDraw | null> {
  try {
    const status = await getStatus();
    return status.draw;
  } catch {
    return null;
  }
}

export function contestDrawNotice(
  draw: ContestDraw | null | undefined,
  labels: { winner: string; none: string }
): string | null {
  if (!draw) return null;
  if (draw.winner_user_id) {
    const name = draw.winner_display_name?.trim() || draw.winner_email || "—";
    return labels.winner.replace("{name}", name);
  }
  return labels.none;
}
