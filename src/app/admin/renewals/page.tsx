"use client";

import { useEffect, useMemo, useState } from "react";
import { getAdminToken } from "@/lib/adminAuth";
import { adminPhoneHref, formatAdminPhone } from "@/lib/adminPhone";
import { adminUi } from "@/lib/adminUi";
import { formatRenewalMoney, formatRenewalValue } from "@/lib/renewalDisplay";
import {
  tenantLabel,
  uniqueRenewalStatuses,
  visibleRenewals,
  type RenewalSort,
} from "@/lib/renewalList";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type RenewalPerson = {
  name: string;
  role: string;
  email: string | null;
  phone: string | null;
};

type Renewal = {
  id: number;
  building_id: number;
  building_name: string;
  unit_number: string;
  language: string;
  current_rent: number | null;
  proposed_rent: number | null;
  increase: number | null;
  seventy_five_percent: number | null;
  rent_plus_75_percent: number | null;
  lease_start: string | null;
  lease_end: string | null;
  distribution_date: string | null;
  status: string;
  days_left: number | null;
  people: RenewalPerson[];
  notes: string | null;
};

const SORT_OPTIONS: { value: RenewalSort; label: string }[] = [
  { value: "unit", label: "Building / unit" },
  { value: "lease_end", label: "Lease end" },
  { value: "days_left", label: "Days left" },
  { value: "status", label: "Status" },
];

export default function RenewalsPage() {
  const [rows, setRows] = useState<Renewal[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [building, setBuilding] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<RenewalSort>("unit");
  const [error, setError] = useState("");
  const buildings = useMemo(
    () => Array.from(new Map(rows.map((r) => [r.building_id, r.building_name])).entries()),
    [rows]
  );
  const statuses = useMemo(() => uniqueRenewalStatuses(rows), [rows]);
  const visible = useMemo(
    () =>
      visibleRenewals(rows, {
        buildingId: building,
        status,
        query,
        sort,
      }),
    [rows, building, status, query, sort]
  );
  const selectedIndex = visible.findIndex((row) => row.id === selectedId);
  const selected = selectedIndex >= 0 ? visible[selectedIndex] : null;

  async function load() {
    try {
      const response = await fetch(`${API}/admin/renewals`, {
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      });
      if (!response.ok) throw new Error(await response.text());
      setRows(await response.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load renewals");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (selectedId != null && !visible.some((row) => row.id === selectedId)) {
      setSelectedId(null);
    }
  }, [selectedId, visible]);

  async function download(id: number) {
    const response = await fetch(`${API}/admin/renewals/${id}/letter.pdf`, {
      headers: { Authorization: `Bearer ${getAdminToken()}` },
    });
    if (!response.ok) {
      setError("Letter download failed");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `renewal-${id}-draft.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function moveSelection(step: number) {
    if (selectedIndex < 0) return;
    const next = visible[selectedIndex + step];
    if (next) setSelectedId(next.id);
  }

  return (
    <main className="admin-page mx-auto max-w-7xl p-4 sm:p-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Lease renewals</h1>
          <p className="mt-1 text-sm text-[var(--ml-steel)]">
            Renewal tracking across buildings
          </p>
        </div>
        <p className="text-sm text-slate-600">
          {visible.length} of {rows.length}
        </p>
      </header>
      <section
        className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        aria-label="Renewal filters"
      >
        <label className="block min-w-0">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Search
          </span>
          <input
            className="w-full rounded border p-2"
            type="search"
            value={query}
            placeholder="Unit or tenant"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="block min-w-0">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Building
          </span>
          <select
            aria-label="Filter by building"
            className="w-full rounded border p-2"
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
          >
            <option value="">All buildings</option>
            {buildings.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-0">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Status
          </span>
          <select
            aria-label="Filter by status"
            className="w-full rounded border p-2"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-0">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Sort
          </span>
          <select
            aria-label="Sort renewals"
            className="w-full rounded border p-2"
            value={sort}
            onChange={(e) => setSort(e.target.value as RenewalSort)}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </section>
      {error && (
        <p role="alert" className="mb-4 text-red-700">
          {error}
        </p>
      )}
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr className="bg-slate-100">
              {[
                "Building / Unit",
                "Tenant",
                "Status",
                "Current",
                "Proposed",
                "Increase",
                "75%",
                "Lease end",
                "Days left",
              ].map((h) => (
                <th key={h} className="p-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr
                key={r.id}
                className="cursor-pointer border-t hover:bg-slate-50"
                onClick={() => setSelectedId(r.id)}
              >
                <td className="whitespace-nowrap p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                    {r.building_name}
                  </p>
                  <p className="font-semibold">{r.unit_number}</p>
                </td>
                <td className="p-3">{tenantLabel(r) || "—"}</td>
                <td className="p-3">{r.status}</td>
                <td className="p-3">{formatRenewalMoney(r.current_rent)}</td>
                <td className="p-3">{formatRenewalMoney(r.proposed_rent)}</td>
                <td className="p-3">{formatRenewalMoney(r.increase)}</td>
                <td className="p-3">{formatRenewalMoney(r.seventy_five_percent)}</td>
                <td className="p-3">{formatRenewalValue(r.lease_end)}</td>
                <td className="p-3">{formatRenewalValue(r.days_left)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && (
          <p className="p-8 text-center text-slate-600">No renewals match these filters</p>
        )}
      </div>
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setSelectedId(null)}
        >
          <aside
            className="h-full w-full max-w-xl overflow-y-auto bg-white p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  {selected.building_name}
                </p>
                <h2 className="text-xl font-bold">{selected.unit_number}</h2>
              </div>
              <button
                className="rounded border px-3 py-1"
                onClick={() => setSelectedId(null)}
              >
                Close
              </button>
            </div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <button
                className="rounded border px-3 py-1 disabled:opacity-40"
                disabled={selectedIndex <= 0}
                onClick={() => moveSelection(-1)}
              >
                Previous
              </button>
              <p className="text-sm text-slate-600">
                {selectedIndex + 1} of {visible.length}
              </p>
              <button
                className="rounded border px-3 py-1 disabled:opacity-40"
                disabled={selectedIndex >= visible.length - 1}
                onClick={() => moveSelection(1)}
              >
                Next
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {(
                [
                  ["Status", selected.status],
                  ["Language", selected.language],
                  ["Current rent", formatRenewalMoney(selected.current_rent)],
                  ["Proposed rent", formatRenewalMoney(selected.proposed_rent)],
                  ["Increase", formatRenewalMoney(selected.increase)],
                  ["75% increase", formatRenewalMoney(selected.seventy_five_percent)],
                  ["Rent + 75%", formatRenewalMoney(selected.rent_plus_75_percent)],
                  ["Lease start", formatRenewalValue(selected.lease_start)],
                  ["Lease end", formatRenewalValue(selected.lease_end)],
                  ["Distribution", formatRenewalValue(selected.distribution_date)],
                  ["Days left", formatRenewalValue(selected.days_left)],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-6 font-bold">People</h3>
            {(selected.people ?? []).length ? (
              <ul className="mt-3 space-y-3">
                {(selected.people ?? []).map((person, index) => (
                  <li key={`${person.name}-${index}`} className={adminUi.cardPad}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="min-w-0 break-words font-semibold">{person.name}</p>
                      <span className="inline-flex rounded-md border border-[var(--ml-line)] px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">
                        {person.role}
                      </span>
                    </div>
                    <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="min-w-0">
                        <dt className={adminUi.fieldLabel}>Email</dt>
                        <dd className="mt-1 break-all text-sm">
                          {person.email ? (
                            <a className={adminUi.link} href={`mailto:${person.email}`}>
                              {person.email}
                            </a>
                          ) : (
                            "—"
                          )}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className={adminUi.fieldLabel}>Phone</dt>
                        <dd className="mt-1 text-sm">
                          {person.phone ? (
                            <a className={adminUi.link} href={adminPhoneHref(person.phone)}>
                              {formatAdminPhone(person.phone)}
                            </a>
                          ) : (
                            "—"
                          )}
                        </dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-600">No people on this renewal</p>
            )}
            {selected.notes && <p className="mt-4">{selected.notes}</p>}
            <button
              onClick={() => void download(selected.id)}
              className="mt-7 w-full rounded bg-slate-900 px-4 py-2 font-semibold text-white sm:w-auto"
            >
              Download letter (DRAFT)
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}
