"use client";

import { useState } from "react";
import {
  cancelAgentVisit,
  listAgentVisitSlots,
  submitAgentVisitSlot,
  viewAgentVisitKeys,
} from "@/lib/adminApi";
import {
  type AgentVisit,
  type VisitLocale,
  formatDay,
  formatTime,
  formatWhen,
  groupSlotsByDay,
} from "@/lib/agentVisits";

const COPY = {
  en: {
    request: "Request a visit",
    pick: "Pick another time",
    pending: "Waiting for the tenant's answer",
    needs_calendar: "Declined. Waiting for the tenant to share when they are available.",
    pick_time: "The tenant shared when they are available.",
    confirmed: "Confirmed",
    keysLocked: "Key instructions unlock 30 minutes before the visit.",
    keys: "Show key instructions",
    noKeys: "No key instructions on file. Please contact the building administrator.",
    day: "Day",
    time: "Time (15 minutes)",
    send: "Send request",
    confirm: "Confirm this time",
    close: "Close",
    cancel: "Cancel the visit",
    cancelAsk: "Cancel this visit? The tenant will be told.",
    yes: "Yes, cancel",
    no: "No, keep it",
    none: "No open times. Please contact the building administrator.",
    loading: "Loading…",
    failed: "Something went wrong. Please try again.",
  },
  fr: {
    request: "Demander une visite",
    pick: "Choisir un autre moment",
    pending: "En attente de la réponse du locataire",
    needs_calendar: "Refusée. En attente des disponibilités du locataire.",
    pick_time: "Le locataire a indiqué ses disponibilités.",
    confirmed: "Confirmée",
    keysLocked: "Les instructions pour les clés s'affichent 30 minutes avant la visite.",
    keys: "Voir les instructions pour les clés",
    noKeys: "Aucune instruction pour les clés. Veuillez contacter l'administrateur de l'immeuble.",
    day: "Jour",
    time: "Heure (15 minutes)",
    send: "Envoyer la demande",
    confirm: "Confirmer ce moment",
    close: "Fermer",
    cancel: "Annuler la visite",
    cancelAsk: "Annuler cette visite? Le locataire sera avisé.",
    yes: "Oui, annuler",
    no: "Non, la garder",
    none: "Aucun moment libre. Veuillez contacter l'administrateur de l'immeuble.",
    loading: "Chargement…",
    failed: "Une erreur est survenue. Veuillez réessayer.",
  },
} as const;

const BTN = "min-h-11 rounded-md px-3 py-2 text-sm font-medium disabled:opacity-50";
const PRIMARY = `${BTN} bg-slate-900 text-white`;
const PLAIN = `${BTN} border border-slate-300 bg-white text-slate-800`;
const FIELD = "mt-1 block min-h-11 w-full rounded-md border border-slate-300 bg-white px-2 text-base";

export default function AgentVisitActions({
  unitId,
  visit,
  locale,
  onChanged,
}: {
  unitId: number;
  visit?: AgentVisit;
  locale: VisitLocale;
  onChanged: () => Promise<void>;
}) {
  const c = COPY[locale];
  const [slots, setSlots] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState("");
  const [slot, setSlot] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [keys, setKeys] = useState<string | null>(null);

  const target = visit ? { visitId: visit.id } : { unitId };
  const days = groupSlotsByDay(slots ?? []);
  const canPick = !visit || visit.status === "pick_time";

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : c.failed);
    } finally {
      setBusy(false);
    }
  }

  function chooseDay(value: string, from = days) {
    setDay(value);
    setSlot(from.find((d) => d.day === value)?.slots[0] ?? "");
  }

  const openPicker = () => {
    setOpen(true);
    setSlots(null);
    void run(async () => {
      const next = await listAgentVisitSlots(target);
      const grouped = groupSlotsByDay(next);
      setSlots(next);
      chooseDay(grouped[0]?.day ?? "", grouped);
    });
  };

  const submit = () =>
    run(async () => {
      await submitAgentVisitSlot(target, slot);
      setOpen(false);
      await onChanged();
    });

  const cancel = () =>
    run(async () => {
      if (!visit) return;
      await cancelAgentVisit(visit.id);
      setAsking(false);
      setOpen(false);
      await onChanged();
    });

  const showKeys = () =>
    run(async () => {
      if (!visit) return;
      const found = await viewAgentVisitKeys(visit.id);
      setKeys(found.key_instructions || c.noKeys);
    });

  return (
    <div className="w-full space-y-3 text-sm">
      {visit && visit.status in c && (
        <p>
          {c[visit.status as "pending"]}
          {(visit.status === "pending" || visit.status === "confirmed") && (
            <strong className="block">{formatWhen(visit.starts_at, locale)}</strong>
          )}
        </p>
      )}

      {visit?.status === "confirmed" && !visit.keys_unlocked && <p>{c.keysLocked}</p>}
      {visit?.keys_unlocked &&
        (keys ? (
          <p className="whitespace-pre-line rounded-md bg-blue-50 p-3">{keys}</p>
        ) : (
          <button type="button" className={PRIMARY} disabled={busy} onClick={() => void showKeys()}>
            {c.keys}
          </button>
        ))}

      {!open && !asking && (
        <div className="flex flex-wrap gap-2">
          {canPick && (
            <button type="button" className={PRIMARY} onClick={openPicker}>
              {visit ? c.pick : c.request}
            </button>
          )}
          {visit && (
            <button type="button" className={PLAIN} onClick={() => setAsking(true)}>
              {c.cancel}
            </button>
          )}
        </div>
      )}

      {asking && (
        <div className="space-y-2">
          <p>{c.cancelAsk}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={PRIMARY} disabled={busy} onClick={() => void cancel()}>
              {c.yes}
            </button>
            <button type="button" className={PLAIN} disabled={busy} onClick={() => setAsking(false)}>
              {c.no}
            </button>
          </div>
        </div>
      )}

      {open && (
        <div className="space-y-3 rounded-md bg-slate-50 p-3">
          {!slots && busy && <p>{c.loading}</p>}
          {slots && days.length === 0 && <p>{c.none}</p>}
          {days.length > 0 && (
            <>
              <label className="block">
                {c.day}
                <select className={FIELD} value={day} onChange={(e) => chooseDay(e.target.value)}>
                  {days.map((d) => (
                    <option key={d.day} value={d.day}>
                      {formatDay(d.day, locale)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                {c.time}
                <select className={FIELD} value={slot} onChange={(e) => setSlot(e.target.value)}>
                  {(days.find((d) => d.day === day)?.slots ?? []).map((s) => (
                    <option key={s} value={s}>
                      {formatTime(s, locale)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {days.length > 0 && (
              <button
                type="button"
                className={PRIMARY}
                disabled={busy || !slot}
                onClick={() => void submit()}
              >
                {visit ? c.confirm : c.send}
              </button>
            )}
            <button type="button" className={PLAIN} disabled={busy} onClick={() => setOpen(false)}>
              {c.close}
            </button>
          </div>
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
