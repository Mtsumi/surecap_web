"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { adminMe, type AdminUser } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { adminPhoneHref, formatAdminPhone } from "@/lib/adminPhone";
import { adminUi } from "@/lib/adminUi";
import { formatRenewalMoney, formatRenewalValue } from "@/lib/renewalDisplay";
import {
  renewalDaysLeftHint,
  renewalStatusHint,
  visibleRenewalNotes,
} from "@/lib/renewalHints";
import {
  tenantLabel,
  uniqueRenewalStatuses,
  visibleRenewals,
  type RenewalDaysLeft,
  type RenewalSort,
} from "@/lib/renewalList";
import { afterVisitStatusLabel } from "@/lib/renewalAfterVisit";
import { useAdminLocaleContext } from "../AdminLocaleContext";
import { RenewalActivitySection } from "./RenewalActivitySection";
import { RenewalAfterVisitSection } from "./RenewalAfterVisitSection";
import { RenewalConfirmationSection } from "./RenewalConfirmationSection";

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
  target_rent: number | null;
  lease_start: string | null;
  lease_end: string | null;
  distribution_date: string | null;
  status: string;
  days_left: RenewalDaysLeft;
  people: RenewalPerson[];
  notes: string | null;
  agreed_rent?: number | null;
  pending_accepted_rent?: number | null;
  pending_accepted_note?: string | null;
  accepted_rent_approval?: string | null;
};

const SORT_OPTIONS: { value: RenewalSort; label: string }[] = [
  { value: "unit", label: "Building / unit" },
  { value: "distribution_date", label: "Distribution date" },
  { value: "days_left", label: "Days left" },
  { value: "status", label: "Status" },
];

function parseRentInput(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export default function RenewalsPage() {
  const { locale } = useAdminLocaleContext();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [rows, setRows] = useState<Renewal[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activityVersion, setActivityVersion] = useState(0);
  const [confirmationSyncVersion, setConfirmationSyncVersion] = useState(0);
  const [building, setBuilding] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [distributionFrom, setDistributionFrom] = useState("");
  const [distributionTo, setDistributionTo] = useState("");
  const [sort, setSort] = useState<RenewalSort>("unit");
  const [proposedDraft, setProposedDraft] = useState("");
  const [saving, setSaving] = useState(false);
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
        distributionFrom,
        distributionTo,
        sort,
      }),
    [rows, building, status, query, distributionFrom, distributionTo, sort]
  );
  const selectedIndex = visible.findIndex((row) => row.id === selectedId);
  const selected = selectedIndex >= 0 ? visible[selectedIndex] : null;
  const draftRent = parseRentInput(proposedDraft);
  const draftIncrease =
    selected?.current_rent != null && draftRent != null
      ? draftRent - selected.current_rent
      : null;
  const proposedDirty =
    selected != null &&
    (selected.proposed_rent == null
      ? proposedDraft.trim() !== ""
      : draftRent !== selected.proposed_rent);
  const selectedNotes = visibleRenewalNotes(selected?.notes);
  const selectedStatusHint = renewalStatusHint(selected?.status);
  const selectedDaysHint = renewalDaysLeftHint(selected?.days_left);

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
    void adminMe()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || rows.length === 0) return;
    const raw = new URLSearchParams(window.location.search).get("renewal");
    if (!raw) return;
    const targetId = Number(raw);
    if (Number.isInteger(targetId) && rows.some((row) => row.id === targetId)) {
      setSelectedId((prev) => (prev == null ? targetId : prev));
    }
  }, [rows]);

  useEffect(() => {
    if (selectedId != null && !visible.some((row) => row.id === selectedId)) {
      setSelectedId(null);
    }
  }, [selectedId, visible]);

  useEffect(() => {
    setProposedDraft(
      selected?.proposed_rent != null ? String(selected.proposed_rent) : ""
    );
  }, [selected?.id, selected?.proposed_rent]);

  async function saveProposedRent() {
    if (!selected || draftRent == null) {
      setError("Enter a suggested new rent before saving");
      return false;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`${API}/admin/renewals/${selected.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${getAdminToken()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ proposed_rent: draftRent }),
      });
      if (!response.ok) throw new Error(await response.text());
      const updated = (await response.json()) as Renewal;
      setRows((current) =>
        current.map((row) => (row.id === updated.id ? { ...row, ...updated } : row))
      );
      setActivityVersion((v) => v + 1);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save suggested rent");
      return false;
    } finally {
      setSaving(false);
    }
  }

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
    a.download = `renewal-${id}-letter.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function generateLetter() {
    if (!selected) return;
    if (proposedDirty) {
      const saved = await saveProposedRent();
      if (!saved) return;
    }
    if (draftRent == null && selected.proposed_rent == null) {
      setError("Save a suggested new rent before generating the letter");
      return;
    }
    await download(selected.id);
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
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/admin/scheduling" className={adminUi.link}>
            Scheduling
          </Link>
          <Link href="/admin/renewals/invites" className={adminUi.link}>
            Booking invites
          </Link>
          <p className="text-sm text-slate-600">
            {visible.length} of {rows.length}
          </p>
        </div>
      </header>
      <section
        className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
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
              <option key={value} value={value} title={renewalStatusHint(value) ?? undefined}>
                {renewalStatusHint(value) ? `${value} — ${renewalStatusHint(value)}` : value}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-0">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Distribution from
          </span>
          <input
            aria-label="Distribution date from"
            className="w-full rounded border p-2"
            type="date"
            value={distributionFrom}
            onChange={(e) => setDistributionFrom(e.target.value)}
          />
        </label>
        <label className="block min-w-0">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Distribution to
          </span>
          <input
            aria-label="Distribution date to"
            className="w-full rounded border p-2"
            type="date"
            value={distributionTo}
            onChange={(e) => setDistributionTo(e.target.value)}
          />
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
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead>
            <tr className="bg-slate-100">
              {[
                "Building / Unit",
                "Tenant",
                "Status",
                "Current",
                "Target",
                "Proposed",
                "Increase",
                "Distribution",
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
                <td className="p-3">
                  <span
                    className="cursor-help underline decoration-dotted underline-offset-2"
                    title={renewalStatusHint(r.status) ?? undefined}
                  >
                    {r.status}
                  </span>
                </td>
                <td className="p-3">{formatRenewalMoney(r.current_rent)}</td>
                <td className="p-3">{formatRenewalMoney(r.target_rent)}</td>
                <td className="p-3">{formatRenewalMoney(r.proposed_rent)}</td>
                <td className="p-3">{formatRenewalMoney(r.increase)}</td>
                <td className="p-3">{formatRenewalValue(r.distribution_date)}</td>
                <td className="p-3">
                  <span
                    className="cursor-help underline decoration-dotted underline-offset-2"
                    title={renewalDaysLeftHint(r.days_left) ?? undefined}
                  >
                    {formatRenewalValue(r.days_left)}
                  </span>
                </td>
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
                  ["Status", afterVisitStatusLabel(selected.status, locale), selectedStatusHint],
                  ["Language", selected.language, null],
                  ["Current rent", formatRenewalMoney(selected.current_rent), null],
                  ["Target rent", formatRenewalMoney(selected.target_rent), null],
                  ["Proposed rent", formatRenewalMoney(selected.proposed_rent), null],
                  ["Increase", formatRenewalMoney(selected.increase), null],
                  ["75% increase", formatRenewalMoney(selected.seventy_five_percent), null],
                  ["Rent + 75%", formatRenewalMoney(selected.rent_plus_75_percent), null],
                  ["Lease start", formatRenewalValue(selected.lease_start), null],
                  ["Lease end", formatRenewalValue(selected.lease_end), null],
                  ["Distribution", formatRenewalValue(selected.distribution_date), null],
                  ["Days left", formatRenewalValue(selected.days_left), selectedDaysHint],
                ] as const
              ).map(([k, v, hint]) => (
                <div key={k}>
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-semibold" title={hint ?? undefined}>
                    {v}
                  </dd>
                  {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
                </div>
              ))}
            </dl>
            {user?.is_super_admin ? (
            <div className="mt-5 rounded border p-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Suggested new rent
                </span>
                <input
                  className="w-full rounded border p-2"
                  type="number"
                  min="0"
                  step="0.01"
                  value={proposedDraft}
                  onChange={(e) => setProposedDraft(e.target.value)}
                />
              </label>
              <p className="mt-2 text-sm text-slate-600">
                Suggested increase: {formatRenewalMoney(draftIncrease)}
              </p>
              <button
                className="mt-3 rounded border px-3 py-1 disabled:opacity-40"
                disabled={saving || !proposedDirty || draftRent == null}
                onClick={() => void saveProposedRent()}
              >
                {saving ? "Saving…" : "Save suggested rent"}
              </button>
            </div>
            ) : null}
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
            {selectedNotes && <p className="mt-4">{selectedNotes}</p>}
            <RenewalAfterVisitSection
              renewal={selected}
              isSuperAdmin={Boolean(user?.is_super_admin)}
              locale={locale}
              onChanged={() => {
                void load();
                setActivityVersion((v) => v + 1);
              }}
            />
            {selected.status === "RC" ? (
              <RenewalConfirmationSection
                renewalId={selected.id}
                refreshKey={activityVersion}
                onChanged={() => setActivityVersion((v) => v + 1)}
                onSynced={() => setConfirmationSyncVersion((v) => v + 1)}
              />
            ) : null}
            <RenewalActivitySection
              renewalId={selected.id}
              refreshKey={activityVersion + confirmationSyncVersion}
            />
            <button
              onClick={() => void generateLetter()}
              className="mt-7 w-full rounded bg-slate-900 px-4 py-2 font-semibold text-white sm:w-auto"
            >
              Generate letter
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}
