"use client";

import { useEffect, useMemo, useState } from "react";
import { useAdminLocaleContext } from "../AdminLocaleContext";
import { AdminUser, adminMe, listAdminUsers } from "@/lib/adminApi";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import {
  SWEEPSTAKES_END,
  SWEEPSTAKES_START,
  isSweepstakesParticipant,
  sweepstakesTaskFor,
} from "@/lib/sweepstakes";
import {
  SweepstakesActivity,
  collectSweepstakesActivity,
  countEntries,
  earnedEntryOn,
  fetchAllApplications,
  fetchAllTickets,
  sweepstakesDaysSoFar,
} from "@/lib/sweepstakesEntries";

/**
 * Super-admin log for the Christmas sweepstakes. Nothing new is stored: each
 * person's daily entry is worked out from the "TEST" tickets and applications
 * they created. Bonus entries (bug reports) are tracked by Steve by hand.
 */

function activityLabel(a: SweepstakesActivity, fr: boolean): string {
  const labels: Record<SweepstakesActivity["kind"], [string, string]> = {
    "ticket-opened": ["Billet test ouvert", "Test ticket opened"],
    "ticket-closed": ["Billet test fermé", "Test ticket closed"],
    application: ["Fausse demande", "Fake application"],
    "application-refused": ["Demande test refusée", "Test application refused"],
  };
  return `${labels[a.kind][fr ? 0 : 1]} #${a.recordId}`;
}

function personName(user: AdminUser): string {
  return user.display_name?.trim() || user.email;
}

export default function AdminSweepstakesPage() {
  const { locale } = useAdminLocaleContext();
  const fr = locale === "fr";

  const [me, setMe] = useState<AdminUser | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [activities, setActivities] = useState<SweepstakesActivity[]>([]);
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
        const found = collectSweepstakesActivity(participants, tickets, applications);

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
  }, [locale]);

  const days = useMemo(() => sweepstakesDaysSoFar(), []);

  const totals = useMemo(() => {
    const map = new Map<number, number>();
    for (const user of users) map.set(user.id, countEntries(user.id, activities));
    return map;
  }, [users, activities]);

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
                    const earned = earnedEntryOn(day, user.id, activities);
                    return (
                      <li key={user.id}>
                        {earned ? "✅" : "⬜"} <strong>{personName(user)}</strong>
                        {mine.length ? ` · ${mine.map((a) => activityLabel(a, fr)).join(", ")}` : ""}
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
