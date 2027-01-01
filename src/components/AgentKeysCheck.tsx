"use client";

import { useState } from "react";
import { answerAgentKeysCheck } from "@/lib/adminApi";
import { type AgentVisit, type VisitLocale, formatWhen } from "@/lib/agentVisits";

const COPY = {
  en: {
    question: "Were the keys put back where they belong?",
    yes: "Yes",
    no: "No",
    explain: "What happened?",
    send: "Send to the building administrator",
    back: "Back",
    failed: "Something went wrong. Please try again.",
  },
  fr: {
    question: "Les clés ont-elles été remises à leur place?",
    yes: "Oui",
    no: "Non",
    explain: "Que s'est-il passé?",
    send: "Envoyer à l'administrateur de l'immeuble",
    back: "Retour",
    failed: "Une erreur est survenue. Veuillez réessayer.",
  },
} as const;

const BTN = "min-h-11 rounded-md px-4 py-2 text-sm font-medium disabled:opacity-50";
const PRIMARY = `${BTN} bg-slate-900 text-white`;
const PLAIN = `${BTN} border border-slate-300 bg-white text-slate-800`;

export default function AgentKeysCheck({
  visit,
  place,
  locale,
  onAnswered,
}: {
  visit: AgentVisit;
  place: string;
  locale: VisitLocale;
  onAnswered: () => Promise<void>;
}) {
  const c = COPY[locale];
  const [explaining, setExplaining] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function answer(returned: boolean) {
    setBusy(true);
    setError("");
    try {
      await answerAgentKeysCheck(visit.id, returned, returned ? "" : note.trim());
      await onAnswered();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : c.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-3 rounded-lg border border-yellow-400 bg-yellow-50 p-4 text-sm">
      <p>
        <strong className="block text-base">{c.question}</strong>
        {[place, formatWhen(visit.starts_at, locale)].filter(Boolean).join(", ")}
      </p>
      {explaining ? (
        <>
          <label className="block">
            {c.explain}
            <textarea
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white p-2 text-base"
              rows={3}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={PRIMARY}
              disabled={busy || !note.trim()}
              onClick={() => void answer(false)}
            >
              {c.send}
            </button>
            <button
              type="button"
              className={PLAIN}
              disabled={busy}
              onClick={() => setExplaining(false)}
            >
              {c.back}
            </button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          <button type="button" className={PRIMARY} disabled={busy} onClick={() => void answer(true)}>
            {c.yes}
          </button>
          <button type="button" className={PLAIN} disabled={busy} onClick={() => setExplaining(true)}>
            {c.no}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
