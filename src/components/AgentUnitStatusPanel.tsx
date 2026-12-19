"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdminLocaleContext } from "@/app/admin/AdminLocaleContext";
import {
  type AgentUnitStatus,
  listAgentUnitStatus,
} from "@/lib/adminApi";

// Green = vacant, red = occupied or rented. Yellow (pending visit) and blue
// (confirmed visit) come with the visit request flow.
const COPY = {
  en: {
    title: "Unit status",
    subtitle: "For-rent units in your buildings.",
    vacant: "Vacant",
    occupied: "Occupied",
    overridden: "Set by admin",
    requestVisit: "Request a visit",
    requestVisitSoon: "Visit requests coming soon",
    empty: "No for-rent units right now.",
    error: "Could not load unit status.",
  },
  fr: {
    title: "Statut des logements",
    subtitle: "Logements à louer dans vos immeubles.",
    vacant: "Vacant",
    occupied: "Occupé",
    overridden: "Fixé par un administrateur",
    requestVisit: "Demander une visite",
    requestVisitSoon: "Demandes de visite bientôt disponibles",
    empty: "Aucun logement à louer pour le moment.",
    error: "Impossible de charger le statut des logements.",
  },
} as const;

export default function AgentUnitStatusPanel() {
  const { locale } = useAdminLocaleContext();
  const c = locale === "fr" ? COPY.fr : COPY.en;
  const [units, setUnits] = useState<AgentUnitStatus[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setUnits(await listAgentUnitStatus());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="mt-8" aria-labelledby="unit-status-title">
      <h2 id="unit-status-title" className="text-lg font-semibold">
        {c.title}
      </h2>
      <p className="mt-1 text-sm text-slate-600">{c.subtitle}</p>
      {failed && <p className="mt-3 text-sm text-red-700">{c.error}</p>}
      {units && units.length === 0 && <p className="mt-3 text-sm text-slate-600">{c.empty}</p>}
      {units && units.length > 0 && (
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {units.map((u) => {
            const vacant = u.status === "vacant";
            return (
              <li
                key={u.unit_id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {u.building_name} · {u.unit_number}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-sm">
                    <span
                      aria-hidden="true"
                      className={`inline-block h-3 w-3 rounded-full ${vacant ? "bg-green-600" : "bg-red-600"}`}
                    />
                    <span>{vacant ? c.vacant : c.occupied}</span>
                    {u.overridden && <span className="text-xs text-slate-500">({c.overridden})</span>}
                  </p>
                </div>
                {vacant && u.key_instructions && (
                  <p className="mt-2 whitespace-pre-line rounded-md bg-green-50 p-2 text-sm text-slate-800">
                    {u.key_instructions}
                  </p>
                )}
                {!vacant && (
                  <button
                    type="button"
                    disabled
                    title={c.requestVisitSoon}
                    className="shrink-0 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-400"
                  >
                    {c.requestVisit}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
