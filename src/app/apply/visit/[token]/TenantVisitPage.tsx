"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CALENDAR_HOURS,
  type TenantAction,
  type TenantVisit,
  type VisitLocale,
  formatDay,
  formatWhen,
  hourKey,
  tenantVisitRequest,
  toggleDay,
} from "@/lib/agentVisits";

const COPY = {
  fr: {
    title: "Visite de votre logement",
    intro: "souhaite faire visiter votre logement.",
    length: "Durée : 15 minutes",
    entry: "Si vous approuvez, l'agent pourra entrer même si vous êtes absent.",
    approve: "Approuver",
    decline: "Refuser",
    approveConfirm: "Oui, j'approuve cette visite",
    declineConfirm: "Oui, je refuse ce moment",
    back: "Retour",
    calendarTitle: "Quand n'êtes-vous pas disponible?",
    calendarHelp:
      "Cochez les heures où une visite est impossible. L'agent choisira 15 minutes parmi les autres heures, et la visite sera confirmée. Vous recevrez un courriel avec un lien pour annuler.",
    wholeDay: "Toute la journée",
    send: "Envoyer mes disponibilités",
    waiting: "Merci. L'agent choisira un moment parmi vos disponibilités. Vous recevrez une confirmation.",
    confirmed: "La visite est confirmée.",
    confirmedEntry: "L'agent pourra entrer même si vous êtes absent.",
    cancel: "Annuler la visite",
    cancelConfirm: "Oui, annuler la visite",
    cancelled: "Cette visite est annulée. Vous n'avez rien à faire.",
    expired: "Cette demande n'est plus active. Vous n'avez rien à faire.",
    invalid: "Ce lien n'est pas valide ou a expiré. Veuillez contacter Montreal Living.",
    failed: "Votre réponse n'a pas été enregistrée. Veuillez réessayer.",
    loadFailed: "La page n'a pas pu se charger. Veuillez réessayer.",
    retry: "Réessayer",
    loading: "Chargement…",
  },
  en: {
    title: "Visit of your apartment",
    intro: "would like to show your apartment.",
    length: "Length: 15 minutes",
    entry: "If you approve, the agent may enter even if you are not home.",
    approve: "Approve",
    decline: "Decline",
    approveConfirm: "Yes, I approve this visit",
    declineConfirm: "Yes, I decline this time",
    back: "Back",
    calendarTitle: "When are you not available?",
    calendarHelp:
      "Check the hours when a visit is not possible. The agent will pick 15 minutes from the other hours, and the visit will be confirmed. You will get an email with a link to cancel.",
    wholeDay: "Whole day",
    send: "Send my availability",
    waiting: "Thank you. The agent will pick one of your available times. You will get a confirmation.",
    confirmed: "The visit is confirmed.",
    confirmedEntry: "The agent may enter even if you are not home.",
    cancel: "Cancel the visit",
    cancelConfirm: "Yes, cancel the visit",
    cancelled: "This visit is cancelled. You do not need to do anything.",
    expired: "This request is no longer active. You do not need to do anything.",
    invalid: "This link is not valid or has expired. Please contact Montreal Living.",
    failed: "Your answer was not saved. Please try again.",
    loadFailed: "The page could not load. Please try again.",
    retry: "Try again",
    loading: "Loading…",
  },
} as const;

const BTN = "min-h-12 w-full rounded-lg px-4 py-3 text-base font-semibold disabled:opacity-60";
const GREEN = `${BTN} bg-[#166534] text-white`;
const RED = `${BTN} bg-[#991b1b] text-white`;
const PLAIN = `${BTN} border border-[#a8a29e] bg-white text-[#1c1917]`;

type Choice = "approve" | "decline" | "cancel";

export default function TenantVisitPage({ token, choice }: { token: string; choice?: string }) {
  const [visit, setVisit] = useState<TenantVisit | null>(null);
  const [locale, setLocale] = useState<VisitLocale>("fr");
  // A link only opens the matching question. The tenant always taps to confirm,
  // so a mail scanner opening the link can never approve a visit.
  const [asking, setAsking] = useState<Choice | null>(
    choice === "approve" || choice === "decline" ? choice : null
  );
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"invalid" | "failed" | "loadFailed" | null>(null);
  const c = COPY[locale];

  const load = useCallback(async () => {
    setError(null);
    try {
      const next = await tenantVisitRequest(token);
      setVisit(next);
      if (next.locale) setLocale(next.locale);
    } catch (e) {
      setError(e instanceof Error && e.message === "404" ? "invalid" : "loadFailed");
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(action: TenantAction, body?: object) {
    setBusy(true);
    setError(null);
    try {
      setVisit(await tenantVisitRequest(token, action, body));
      setAsking(null);
    } catch {
      // The request may have changed since the page opened, so show its real state.
      try {
        setVisit(await tenantVisitRequest(token));
      } catch {
        /* keep what is on screen */
      }
      setError("failed");
    } finally {
      setBusy(false);
    }
  }

  const toggleHour = (key: string) =>
    setBlocked((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const status = visit?.status;

  return (
    <main lang={locale} className="min-h-screen bg-[#f6f3ee] px-4 py-8 text-[#1c1917]">
      <div className="mx-auto w-full max-w-lg rounded-xl border border-[#e7e0d6] bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-[#8b4513]">Montreal Living</p>
          <button
            type="button"
            className="min-h-11 px-3 text-sm underline"
            onClick={() => setLocale(locale === "fr" ? "en" : "fr")}
          >
            {locale === "fr" ? "English" : "Français"}
          </button>
        </div>
        <h1 className="mt-2 text-2xl font-semibold">{c.title}</h1>

        {error && (
          <p role="alert" className="mt-4 text-red-700">
            {c[error]}
          </p>
        )}
        {error === "loadFailed" && (
          <button type="button" className={`${PLAIN} mt-4`} onClick={() => void load()}>
            {c.retry}
          </button>
        )}
        {!visit && !error && <p className="mt-4">{c.loading}</p>}

        {visit && (
          <div className="mt-4 space-y-4">
            {status === "pending" && (
              <p>
                <strong>{visit.agent}</strong> {c.intro}
              </p>
            )}
            <p>
              {visit.building_address}, {visit.unit_number}
            </p>
            {(status === "pending" || status === "confirmed") && (
              <p>
                <strong className="block text-lg">{formatWhen(visit.starts_at, locale)}</strong>
                {c.length}
              </p>
            )}

            {status === "pending" && (
              <>
                <p>{c.entry}</p>
                {asking === "approve" || asking === "decline" ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      className={asking === "approve" ? GREEN : RED}
                      disabled={busy}
                      onClick={() => void send(asking)}
                    >
                      {asking === "approve" ? c.approveConfirm : c.declineConfirm}
                    </button>
                    <button
                      type="button"
                      className={PLAIN}
                      disabled={busy}
                      onClick={() => setAsking(null)}
                    >
                      {c.back}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <button type="button" className={GREEN} onClick={() => setAsking("approve")}>
                      {c.approve}
                    </button>
                    <button type="button" className={PLAIN} onClick={() => setAsking("decline")}>
                      {c.decline}
                    </button>
                  </div>
                )}
              </>
            )}

            {status === "needs_calendar" && (
              <>
                <h2 className="text-lg font-semibold">{c.calendarTitle}</h2>
                <p>{c.calendarHelp}</p>
                {visit.calendar_days.map((day) => (
                  <fieldset key={day} className="border-t border-[#e7e0d6] pt-3">
                    <legend className="font-semibold">{formatDay(day, locale)}</legend>
                    <label className="flex min-h-11 items-center gap-3">
                      <input
                        type="checkbox"
                        className="h-5 w-5"
                        checked={CALENDAR_HOURS.every((h) => blocked.has(hourKey(day, h)))}
                        onChange={() => setBlocked((current) => toggleDay(current, day))}
                      />
                      {c.wholeDay}
                    </label>
                    <div className="mt-2 grid grid-cols-4 gap-2">
                      {CALENDAR_HOURS.map((hour) => {
                        const key = hourKey(day, hour);
                        const on = blocked.has(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={on}
                            className={`min-h-11 rounded-md border text-sm ${
                              on
                                ? "border-[#991b1b] bg-[#991b1b] text-white line-through"
                                : "border-[#a8a29e] bg-white"
                            }`}
                            onClick={() => toggleHour(key)}
                          >
                            {`${String(hour).padStart(2, "0")}:00`}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
                <button
                  type="button"
                  className={GREEN}
                  disabled={busy}
                  onClick={() => void send("calendar", { unavailable: Array.from(blocked) })}
                >
                  {c.send}
                </button>
              </>
            )}

            {status === "pick_time" && <p>{c.waiting}</p>}

            {status === "confirmed" && (
              <>
                <p className="font-semibold text-[#166534]">{c.confirmed}</p>
                <p>{c.confirmedEntry}</p>
                {asking === "cancel" ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      className={RED}
                      disabled={busy}
                      onClick={() => void send("cancel")}
                    >
                      {c.cancelConfirm}
                    </button>
                    <button
                      type="button"
                      className={PLAIN}
                      disabled={busy}
                      onClick={() => setAsking(null)}
                    >
                      {c.back}
                    </button>
                  </div>
                ) : (
                  <button type="button" className={PLAIN} onClick={() => setAsking("cancel")}>
                    {c.cancel}
                  </button>
                )}
              </>
            )}

            {status === "cancelled" && <p>{c.cancelled}</p>}
            {status === "expired" && <p>{c.expired}</p>}
          </div>
        )}
      </div>
    </main>
  );
}
