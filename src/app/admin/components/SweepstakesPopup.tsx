"use client";

import { useEffect, useState } from "react";
import type { AdminUser } from "@/lib/adminApi";
import type { Locale } from "@/lib/i18n";
import {
  SweepstakesTask,
  isSweepstakesOrganizer,
  isSweepstakesParticipant,
  sweepstakesCopy,
  sweepstakesTaskFor,
  sweepstakesToday,
} from "@/lib/sweepstakes";
import {
  collectSweepstakesActivity,
  countEntries,
  entryDaysLeft,
  fetchAllApplications,
  fetchAllTickets,
} from "@/lib/sweepstakesEntries";

const SEEN_KEY_PREFIX = "ml_sweepstakes_seen";

function readSeen(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function markSeen(key: string): void {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // Storage blocked (e.g. strict browser settings): popup may show again; harmless.
  }
}

/** Daily "Montreal Living Christmas Sweepstakes" popup for building administrators. */
export default function SweepstakesPopup({
  user,
  locale,
}: {
  user: AdminUser | null;
  locale: Locale;
}) {
  const [task, setTask] = useState<SweepstakesTask | null>(null);
  const [seenKey, setSeenKey] = useState<string | null>(null);
  const [standing, setStanding] = useState<{ entries: number; daysLeft: number } | null>(null);
  const [organizer, setOrganizer] = useState(false);

  useEffect(() => {
    if (!user) return;
    const participant = isSweepstakesParticipant(user);
    const isOrganizer = !participant && isSweepstakesOrganizer(user);
    if (!participant && !isOrganizer) return;
    const today = sweepstakesToday();
    const todaysTask = sweepstakesTaskFor(today);
    if (!todaysTask) return;
    const key = `${SEEN_KEY_PREFIX}:${user.id}:${today}`;
    if (readSeen(key)) return;
    setSeenKey(key);
    setTask(todaysTask);
    setOrganizer(isOrganizer);
    if (isOrganizer) return;

    let cancelled = false;
    Promise.all([fetchAllTickets(), fetchAllApplications()])
      .then(([tickets, applications]) => {
        if (cancelled) return;
        const activity = collectSweepstakesActivity([user], tickets, applications);
        setStanding({
          entries: countEntries(user.id, activity),
          daysLeft: entryDaysLeft(user.id, activity),
        });
      })
      .catch(() => {
        // Count is a nice-to-have; the popup still works without it.
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!task) return null;

  const copy = sweepstakesCopy[locale];
  const text = task.text[locale];

  const close = () => {
    if (seenKey) markSeen(seenKey);
    setTask(null);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sweepstakes-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div
          className="relative px-6 pb-6 pt-7 text-center text-white"
          style={{ background: "linear-gradient(160deg, #b3122e 0%, #7a0c1f 100%)" }}
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            aria-hidden="true"
            style={{
              backgroundImage:
                "radial-gradient(circle at 12% 20%, #fff 1.5px, transparent 2px), radial-gradient(circle at 78% 35%, #fff 1.5px, transparent 2px), radial-gradient(circle at 40% 80%, #fff 1px, transparent 1.5px), radial-gradient(circle at 90% 85%, #fff 1px, transparent 1.5px)",
              backgroundSize: "120px 120px",
            }}
          />
          <p className="relative text-4xl" aria-hidden="true">
            🎄🏒
          </p>
          <h2 id="sweepstakes-title" className="relative mt-3 text-2xl font-bold leading-tight">
            {copy.title}
          </h2>
          <p className="relative mt-3 text-base font-medium leading-snug">{copy.prize}</p>
          <p className="relative mt-2 text-xs uppercase tracking-wider text-white/80">
            {copy.draw}
          </p>
        </div>

        <div className="px-6 pb-6 pt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#b3122e]">
            {copy.today}
          </p>
          <p className="mt-1 text-lg font-semibold">{text.title}</p>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
            {text.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {organizer ? (
            <p className="mt-4 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700">
              👀 {copy.organizer}
            </p>
          ) : (
            <p className="mt-4 rounded-lg bg-[#fdf2f4] px-3 py-2 text-sm font-medium text-[#7a0c1f]">
              🎟️ {copy.entry}
            </p>
          )}
          {standing ? (
            <p className="mt-3 text-sm font-semibold">
              🏆 {copy.standing(standing.entries, standing.daysLeft)}
            </p>
          ) : null}
          {!organizer ? (
            <p className="mt-3 text-sm text-[var(--ml-steel)]">⭐ {copy.bonus}</p>
          ) : null}
          <button
            type="button"
            className="mt-5 w-full rounded-lg px-4 py-3 text-base font-semibold text-white"
            style={{ background: "#b3122e" }}
            onClick={close}
          >
            {copy.close}
          </button>
        </div>
      </div>
    </div>
  );
}
