import {
  AdminUser,
  ApplicationListItem,
  MaintenanceTicket,
  listApplications,
  listMaintenanceTickets,
} from "./adminApi";
import {
  SWEEPSTAKES_END,
  SWEEPSTAKES_START,
  sweepstakesTaskFor,
  sweepstakesToday,
} from "./sweepstakes";

/**
 * Works out sweepstakes activity from records that already exist ("TEST"
 * tickets and applications). Shared by the daily popup ("You have N entries")
 * and the super-admin Sweepstakes page so both always agree.
 */

const PAGE = 100;
const MAX_PAGES = 20;

export type SweepstakesActivity = {
  day: string;
  userId: number;
  taskId: string;
  kind: "ticket-opened" | "ticket-closed" | "application" | "application-refused";
  recordId: number;
};

function isTestText(value: string | null | undefined): boolean {
  return /\btest\b/i.test(value ?? "");
}

function dayOf(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : sweepstakesToday(date);
}

export async function fetchAllTickets(): Promise<MaintenanceTicket[]> {
  const out: MaintenanceTicket[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const batch = await listMaintenanceTickets({ limit: PAGE, offset: page * PAGE });
    out.push(...batch);
    if (batch.length < PAGE) break;
  }
  return out;
}

export async function fetchAllApplications(): Promise<ApplicationListItem[]> {
  const out: ApplicationListItem[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const batch = await listApplications({ limit: PAGE, offset: page * PAGE });
    out.push(...batch.items);
    if (out.length >= batch.total || batch.items.length < PAGE) break;
  }
  return out;
}

export function collectSweepstakesActivity(
  participants: AdminUser[],
  tickets: MaintenanceTicket[],
  applications: ApplicationListItem[]
): SweepstakesActivity[] {
  const ids = new Set(participants.map((u) => u.id));
  const byEmail = new Map(participants.map((u) => [u.email.toLowerCase(), u]));
  const found: SweepstakesActivity[] = [];

  for (const ticket of tickets) {
    if (!isTestText(ticket.title) || !ids.has(ticket.opened_by_id)) continue;
    const opened = dayOf(ticket.created_at);
    if (opened) {
      found.push({
        day: opened,
        userId: ticket.opened_by_id,
        taskId: "test-ticket",
        kind: "ticket-opened",
        recordId: ticket.id,
      });
    }
    if (ticket.status === "closed") {
      const closed = dayOf(ticket.updated_at);
      if (closed) {
        found.push({
          day: closed,
          userId: ticket.opened_by_id,
          taskId: "close-test-ticket",
          kind: "ticket-closed",
          recordId: ticket.id,
        });
      }
    }
  }

  for (const app of applications) {
    const name = `${app.given_name ?? ""} ${app.family_name ?? ""} ${app.applicant_name ?? ""}`;
    if (!isTestText(name)) continue;
    const owner = app.email ? byEmail.get(app.email.toLowerCase()) : undefined;
    if (!owner) continue;
    const created = dayOf(app.created_at);
    if (created) {
      found.push({
        day: created,
        userId: owner.id,
        taskId: "fake-application",
        kind: "application",
        recordId: app.id,
      });
    }
    if (app.status === "rejected") {
      const refused = dayOf(app.updated_at ?? app.rejection_email_sent_at ?? null);
      if (refused) {
        found.push({
          day: refused,
          userId: owner.id,
          taskId: "review-application",
          kind: "application-refused",
          recordId: app.id,
        });
      }
    }
  }
  return found;
}

/** Contest days from the start through today (or the end date, whichever is first). */
export function sweepstakesDaysSoFar(today: string = sweepstakesToday()): string[] {
  const days: string[] = [];
  const last = SWEEPSTAKES_END < today ? SWEEPSTAKES_END : today;
  const cursor = new Date(`${SWEEPSTAKES_START}T12:00:00Z`);
  for (let i = 0; i < 60; i += 1) {
    const iso = cursor.toISOString().slice(0, 10);
    if (iso > last) break;
    days.push(iso);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

/** Did this person do the assigned task on `day`? */
export function earnedEntryOn(
  day: string,
  userId: number,
  activity: SweepstakesActivity[]
): boolean {
  const task = sweepstakesTaskFor(day);
  if (!task) return false;
  return activity.some((a) => a.day === day && a.userId === userId && a.taskId === task.id);
}

export function countEntries(userId: number, activity: SweepstakesActivity[]): number {
  return sweepstakesDaysSoFar().filter((day) => earnedEntryOn(day, userId, activity)).length;
}

/** Entry days still to come after today (today included if not yet earned). */
export function entryDaysLeft(userId: number, activity: SweepstakesActivity[]): number {
  const today = sweepstakesToday();
  if (today > SWEEPSTAKES_END) return 0;
  const start = today < SWEEPSTAKES_START ? SWEEPSTAKES_START : today;
  const startMs = Date.parse(`${start}T12:00:00Z`);
  const endMs = Date.parse(`${SWEEPSTAKES_END}T12:00:00Z`);
  const remaining = Math.round((endMs - startMs) / 86_400_000) + 1;
  return earnedEntryOn(today, userId, activity) ? remaining - 1 : remaining;
}
