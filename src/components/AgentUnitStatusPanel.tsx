"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdminLocaleContext } from "@/app/admin/AdminLocaleContext";
import {
  type AgentUnitStatus,
  listAgentUnitStatus,
  listAgentVisits,
} from "@/lib/adminApi";
import type { AgentVisit } from "@/lib/agentVisits";
import AgentKeysCheck from "./AgentKeysCheck";
import AgentVisitActions from "./AgentVisitActions";

// Green = vacant, red = occupied or rented, yellow = visit pending, blue = visit confirmed.
const COPY = {
  en: {
    title: "Unit status",
    subtitle: "For-rent units in your buildings.",
    vacant: "Vacant",
    occupied: "Occupied",
    overridden: "Set by admin",
    visitPending: "Visit pending",
    visitConfirmed: "Visit confirmed",
    empty: "No for-rent units right now.",
    error: "Could not load unit status.",
  },
  fr: {
    title: "Statut des logements",
    subtitle: "Logements à louer dans vos immeubles.",
    vacant: "Vacant",
    occupied: "Occupé",
    overridden: "Fixé par un administrateur",
    visitPending: "Visite en attente",
    visitConfirmed: "Visite confirmée",
    empty: "Aucun logement à louer pour le moment.",
    error: "Impossible de charger le statut des logements.",
  },
} as const;

function unitLabel(units: AgentUnitStatus[] | null, unitId: number): string {
  const unit = units?.find((u) => u.unit_id === unitId);
  return unit ? `${unit.building_name} · ${unit.unit_number}` : "";
}

export default function AgentUnitStatusPanel() {
  const { locale } = useAdminLocaleContext();
  const c = locale === "fr" ? COPY.fr : COPY.en;
  const [units, setUnits] = useState<AgentUnitStatus[] | null>(null);
  const [visits, setVisits] = useState<AgentVisit[]>([]);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const [nextUnits, nextVisits] = await Promise.all([
        listAgentUnitStatus(),
        listAgentVisits(),
      ]);
      setUnits(nextUnits);
      setVisits(nextVisits);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
    // Key instructions unlock while the page is open, so check every minute.
    const timer = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  return (
    <section aria-labelledby="unit-status-title">
      <h2 id="unit-status-title" className="text-lg font-semibold">
        {c.title}
      </h2>
      <p className="mt-1 text-sm text-slate-600">{c.subtitle}</p>
      {failed && <p className="mt-3 text-sm text-red-700">{c.error}</p>}
      {visits
        .filter((v) => v.needs_keys_answer)
        .map((v) => (
          <AgentKeysCheck
            key={v.id}
            visit={v}
            place={unitLabel(units, v.unit_id)}
            locale={locale === "fr" ? "fr" : "en"}
            onAnswered={load}
          />
        ))}
      {units && units.length === 0 && <p className="mt-3 text-sm text-slate-600">{c.empty}</p>}
      {units && units.length > 0 && (
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {units.map((u) => {
            const vacant = u.status === "vacant";
            const visit = vacant ? undefined : visits.find((v) => v.unit_id === u.unit_id && !v.needs_keys_answer);
            const [dot, label] = vacant
              ? ["bg-green-600", c.vacant]
              : !visit
                ? ["bg-red-600", c.occupied]
                : visit.status === "confirmed"
                  ? ["bg-blue-600", c.visitConfirmed]
                  : ["bg-yellow-400", c.visitPending];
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
                      className={`inline-block h-3 w-3 rounded-full ${dot}`}
                    />
                    <span>{label}</span>
                    {u.overridden && <span className="text-xs text-slate-500">({c.overridden})</span>}
                  </p>
                </div>
                {vacant && u.key_instructions && (
                  <p className="mt-2 whitespace-pre-line rounded-md bg-green-50 p-2 text-sm text-slate-800">
                    {u.key_instructions}
                  </p>
                )}
                {!vacant && (
                  <AgentVisitActions
                    unitId={u.unit_id}
                    visit={visit}
                    locale={locale === "fr" ? "fr" : "en"}
                    onChanged={load}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
