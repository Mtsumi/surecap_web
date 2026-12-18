"use client";

import { useEffect, useMemo, useState } from "react";
import { useAdminLocaleContext } from "../AdminLocaleContext";
import {
  AdminUser,
  ApplicationListItem,
  MaintenanceTicket,
  adminMe,
  listAdminUsers,
  listApplications,
  listMaintenanceTickets,
} from "@/lib/adminApi";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import {
  SWEEPSTAKES_END,
  SWEEPSTAKES_START,
  isSweepstakesParticipant,
  sweepstakesTaskFor,
  sweepstakesToday,
} from "@/lib/sweepstakes";

/**
 * Super-admin log for the Christmas sweepstakes. Nothing new is stored: each
 * person's daily entry is worked out from the "TEST" tickets and applications
 * they created. Bonus entries (bug reports) are tracked by Steve by hand.
 */

const PAGE = 100;
const MAX_PAGES = 20;

function isTestText(value: string | null | undefined): boolean {
  return /\btest\b/i.test(value ?? "");
}

function dayOf(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : sweepstakesToday(date);
}

function contestDays(): string[] {
  const days: string[] = [];
  const last = SWEEPSTAKES_END < sweepstakesToday() ? SWEEPSTAKES_END : sweepstakesToday();
  const cursor = new Date(`${SWEEPSTAKES_START}T12:00:00Z`);
  for (let i = 0; i < 60; i += 1) {
    const iso = cursor.toISOString().slice(0, 10);
    if (iso > last) break;
    days.push(iso);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

async function fetchAllTickets(): Promise<MaintenanceTicket[]> {
  const out: MaintenanceTicket[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const batch = await listMaintenanceTickets({ limit: PAGE, offset: page * PAGE });
    out.push(...batch);
    if (batch.length < PAGE) break;
  }
  return out;
}

async function fetchAllApplications(): Promise<ApplicationListItem[]> {
  const out: ApplicationListItem[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const batch = await listApplications({ limit: PAGE, offset: page * PAGE });
    out.push(...batch.items);
    if (out.length >= batch.total || batch.items.length < PAGE) break;
  }
  return out;
}

type Activity = { day: string; userId: number; taskId: string; label: string };

function personName(user: AdminUser): string {
  return user.display_name?.trim() || user.email;
}

export default function AdminSweepstakesPage() {
  const { locale } = useAdminLocaleContext();
  const fr = locale === "fr";

  const [me, setMe] = useState<AdminUser | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const current = await adminMe();
        if (cancelled) return;
        setMe(current);
        if (!current.is_super_admin) return;
        const [team, tickets, applications] = await Promise.all([
          listAdminUsers(),
          fetchAllTickets(),
          fetchAllApplications(),
        ]);
        if (cancelled) return;
        const participants = team.filter(isSweepstakesParticipant);
        const byEmail = new Map(participants.map((u) => [u.email.toLowerCase(), u]));
        const ids = new Set(participants.map((u) => u.id));
        const found: Activity[] = [];

        for (const ticket of tickets) {
          if (!isTestText(ticket.title) || !ids.has(ticket.opened_by_id)) continue;
          const opened = dayOf(ticket.created_at);
          if (opened) {
            found.push({
              day: opened,
              userId: ticket.opened_by_id,
              taskId: "test-ticket",
              label: `${fr ? "Billet test ouvert" : "Test ticket opened"} #${ticket.id}`,
            });
          }
          if (ticket.status === "closed") {
            const closed = dayOf(ticket.updated_at);
            if (closed) {
              found.push({
                day: closed,
                userId: ticket.opened_by_id,
                taskId: "close-test-ticket",
                label: `${fr ? "Billet test fermé" : "Test ticket closed"} #${ticket.id}`,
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
              label: `${fr ? "Fausse demande" : "Fake application"} #${app.id}`,
            });
          }
          if (app.status === "rejected") {
            const refused = dayOf(app.updated_at ?? app.rejection_email_sent_at ?? null);
            if (refused) {
              found.push({
                day: refused,
                userId: owner.id,
                taskId: "review-application",
                label: `${fr ? "Demande test refusée" : "Test application refused"} #${app.id}`,
              });
            }
          }
        }

        setUsers(participants);
        setActivities(found);
      } catch (err) {
        if (!cancelled) setError(formatAdminFetchError(err, locale));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale, fr]);

  const days = useMemo(() => contestDays(), []);

  const totals = useMemo(() => {
    const map = new Map<number, number>();
    for (const day of days) {
      const task = sweepstakesTaskFor(day);
      if (!task) continue;
      for (const user of users) {
        const earned = activities.some(
          (a) => a.day === day && a.userId === user.id && a.taskId === task.id
        );
        if (earned) map.set(user.id, (map.get(user.id) ?? 0) + 1);
      }
    }
    return map;
  }, [days, users, activities]);

  if (me && !me.is_super_admin) {
    return <p className={adminUi.empty}>{fr ? "Accès réservé." : "Not available."}</p>;
  }

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className={adminUi.pageTitle}>{fr ? "Concours de Noël" : "Christmas sweepstakes"}</h1>
      <p className={adminUi.pageSubtitle}>
        {fr
          ? `Du ${SWEEPSTAKES_START} au ${SWEEPSTAKES_END}. Une participation par jour si le test du jour est fait. Les participations bonus (bogues signalés) sont à ajouter à la main.`
          : `${SWEEPSTAKES_START} to ${SWEEPSTAKES_END}. One entry per day when that day's test is done. Bonus entries (bug reports) are added by hand.`}
      </p>

      {error ? <div className={`${adminUi.alertError} mt-4`}>{error}</div> : null}
      {loading ? <p className="mt-6 text-sm">{fr ? "Chargement…" : "Loading…"}</p> : null}

      {!loading && !error ? (
        <>
          <h2 className={`${adminUi.sectionTitle} mt-8`}>
            {fr ? "Participations par personne" : "Entries per person"}
          </h2>
          {users.length === 0 ? (
            <p className={adminUi.empty}>
              {fr ? "Aucun administrateur d'immeuble." : "No building administrators."}
            </p>
          ) : (
            <div className={`${adminUi.tableWrap} mt-3`}>
              <table className={adminUi.table}>
                <thead>
                  <tr>
                    <th>{fr ? "Personne" : "Person"}</th>
                    <th>{fr ? "Participations" : "Entries"}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...users]
                    .sort((a, b) => (totals.get(b.id) ?? 0) - (totals.get(a.id) ?? 0))
                    .map((user) => (
                      <tr key={user.id}>
                        <td>{personName(user)}</td>
                        <td>{totals.get(user.id) ?? 0}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          <h2 className={`${adminUi.sectionTitle} mt-8`}>{fr ? "Jour par jour" : "Day by day"}</h2>
          {days.length === 0 ? (
            <p className={adminUi.empty}>
              {fr ? "Le concours n'a pas encore commencé." : "The contest hasn't started yet."}
            </p>
          ) : null}
          {[...days].reverse().map((day) => {
            const task = sweepstakesTaskFor(day);
            return (
              <section key={day} className={`${adminUi.cardPad} mt-3`}>
                <p className="font-semibold">
                  {day}
                  {task ? ` · ${task.text[locale].title}` : ""}
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {users.map((user) => {
                    const mine = activities.filter((a) => a.day === day && a.userId === user.id);
                    const earned = Boolean(task) && mine.some((a) => a.taskId === task?.id);
                    return (
                      <li key={user.id}>
                        {earned ? "✅" : "⬜"} <strong>{personName(user)}</strong>
                        {mine.length ? ` · ${mine.map((a) => a.label).join(", ")}` : ""}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </>
      ) : null}
    </div>
  );
}
