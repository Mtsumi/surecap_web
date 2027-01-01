"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminMe, type AdminUser } from "@/lib/adminApi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { adminUi } from "@/lib/adminUi";
import {
  approveUnitMedia,
  bulkApproveUnitMedia,
  bulkRejectUnitMedia,
  canApproveUnitMedia,
  fetchStaffMediaBlob,
  listPendingUnitMedia,
  rejectUnitMedia,
  type StaffMedia,
} from "@/lib/unitMediaAdmin";
import { useAdminLocaleContext } from "../AdminLocaleContext";

type BuildingGroup = {
  buildingId: number;
  name: string;
  items: StaffMedia[];
};

function groupByBuilding(rows: StaffMedia[]): BuildingGroup[] {
  const groups = new Map<number, BuildingGroup>();
  for (const item of rows) {
    const existing = groups.get(item.building_id);
    if (existing) {
      existing.items.push(item);
      continue;
    }
    groups.set(item.building_id, {
      buildingId: item.building_id,
      name: item.building_name || `Building ${item.building_id}`,
      items: [item],
    });
  }
  return Array.from(groups.values());
}

export default function UnitMediaApprovalsPage() {
  const { locale } = useAdminLocaleContext();
  const fr = locale === "fr";
  const [me, setMe] = useState<AdminUser | null>(null);
  const [rows, setRows] = useState<StaffMedia[]>([]);
  const [previews, setPreviews] = useState<Record<number, string>>({});
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [bulkReason, setBulkReason] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);

  const groups = useMemo(() => groupByBuilding(rows), [rows]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const selectedCount = selected.length;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const user = await adminMe();
      setMe(user);
      if (!canApproveUnitMedia(user)) {
        setRows([]);
        return;
      }
      const pending = await listPendingUnitMedia();
      setRows(pending);
      setSelected((prev) => prev.filter((id) => pending.some((item) => item.id === id)));
      const next: Record<number, string> = {};
      await Promise.all(
        pending.map(async (item) => {
          next[item.id] = await fetchStaffMediaBlob(item.url);
        })
      );
      setPreviews((prev) => {
        Object.values(prev).forEach((url) => URL.revokeObjectURL(url));
        return next;
      });
    } catch (e) {
      setError(
        formatAdminFetchError(
          e,
          locale,
          fr ? "Impossible de charger les photos." : "Could not load photos."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [fr, locale]);

  useEffect(() => {
    void load();
    return () => {
      setPreviews((prev) => {
        Object.values(prev).forEach((url) => URL.revokeObjectURL(url));
        return {};
      });
    };
  }, [load]);

  const toggle = (id: number) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const setGroupSelected = (items: StaffMedia[], on: boolean) => {
    const ids = items.map((item) => item.id);
    setSelected((prev) => {
      if (on) return Array.from(new Set([...prev, ...ids]));
      return prev.filter((id) => !ids.includes(id));
    });
  };

  const runBulkApprove = async (ids: number[]) => {
    if (ids.length === 0) return;
    setBulkBusy(true);
    setError(null);
    try {
      await bulkApproveUnitMedia(ids);
      setSelected([]);
      setRejectOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approve failed");
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkReject = async () => {
    const reason = bulkReason.trim();
    if (!reason) {
      setError(fr ? "Indiquez une raison." : "Enter a reason.");
      return;
    }
    setBulkBusy(true);
    setError(null);
    try {
      await bulkRejectUnitMedia(selected, reason);
      setSelected([]);
      setBulkReason("");
      setRejectOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reject failed");
    } finally {
      setBulkBusy(false);
    }
  };

  if (loading) {
    return <p className={adminUi.empty}>{fr ? "Chargement…" : "Loading…"}</p>;
  }

  if (!canApproveUnitMedia(me)) {
    return (
      <p className={adminUi.empty}>
        {fr
          ? "Vous n'avez pas accès à l'approbation des photos."
          : "You do not have access to photo approval."}
      </p>
    );
  }

  return (
    <div className={`space-y-6 ${selectedCount > 0 ? "pb-28" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className={adminUi.pageTitle}>
            {fr ? "Photos à approuver" : "Photos to approve"}
          </h1>
          <p className={adminUi.pageSubtitle}>
            {fr
              ? "Les photos et vidéos des concierges apparaissent sur l'annonce après approbation."
              : "Janitor photos and videos go on the listing after approval."}
          </p>
        </div>
        {rows.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={adminUi.btnSecondary}
              disabled={bulkBusy}
              onClick={() =>
                setSelected(
                  selectedCount === rows.length ? [] : rows.map((item) => item.id)
                )
              }
            >
              {selectedCount === rows.length
                ? fr
                  ? "Tout désélectionner"
                  : "Clear selection"
                : fr
                  ? "Tout sélectionner"
                  : "Select all"}
            </button>
            <button
              type="button"
              className={adminUi.btnPrimary}
              disabled={bulkBusy}
              onClick={() => {
                const ok = window.confirm(
                  fr
                    ? `Approuver les ${rows.length} éléments en attente?`
                    : `Approve all ${rows.length} pending items?`
                );
                if (ok) void runBulkApprove(rows.map((item) => item.id));
              }}
            >
              {fr ? "Tout approuver" : "Approve all"}
            </button>
          </div>
        ) : null}
      </div>
      {error ? <p className={adminUi.alertError}>{error}</p> : null}
      {rows.length === 0 ? (
        <p className={adminUi.empty}>
          {fr ? "Aucune photo en attente." : "No photos waiting for approval."}
        </p>
      ) : (
        <div className="space-y-8">
          {groups.map((group) => {
            const groupIds = group.items.map((item) => item.id);
            const groupAll = groupIds.every((id) => selectedSet.has(id));
            return (
              <section key={group.buildingId} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className={adminUi.sectionTitle}>{group.name}</h2>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={groupAll}
                      onChange={(event) =>
                        setGroupSelected(group.items, event.target.checked)
                      }
                    />
                    {fr ? "Tout sélectionner" : "Select all"}
                  </label>
                </div>
                <div className="grid gap-6 md:grid-cols-2">
                  {group.items.map((item) => (
                    <article key={item.id} className={adminUi.cardPad}>
                      <label className="mb-3 flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={selectedSet.has(item.id)}
                          onChange={() => toggle(item.id)}
                        />
                        {fr ? "Sélectionner" : "Select"}
                      </label>
                      {item.kind === "video" && previews[item.id] ? (
                        <video
                          className="h-72 w-full rounded-lg bg-black"
                          src={previews[item.id]}
                          controls
                        />
                      ) : previews[item.id] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={previews[item.id]}
                          alt={item.filename}
                          className="h-72 w-full rounded-lg object-contain bg-[var(--ml-paper)]"
                        />
                      ) : (
                        <div className="h-72 rounded-lg bg-[var(--ml-paper)]" />
                      )}
                      <h2 className="mt-4 text-lg font-semibold">
                        {item.unit_number} · {item.filename}
                      </h2>
                      <p className="text-sm text-[var(--ml-steel)]">{item.uploaded_by_name}</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={adminUi.btnPrimary}
                          disabled={busyId === item.id || bulkBusy}
                          onClick={() => {
                            setBusyId(item.id);
                            void approveUnitMedia(item.id)
                              .then(() => load())
                              .catch((e) =>
                                setError(e instanceof Error ? e.message : "Approve failed")
                              )
                              .finally(() => setBusyId(null));
                          }}
                        >
                          {fr ? "Approuver" : "Approve"}
                        </button>
                      </div>
                      <label className={`${adminUi.fieldLabel} mt-4 block`}>
                        {fr ? "Raison du refus" : "Reject reason"}
                        <input
                          className={`${adminUi.input} mt-1`}
                          value={reasons[item.id] ?? ""}
                          onChange={(event) =>
                            setReasons((prev) => ({ ...prev, [item.id]: event.target.value }))
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className={`${adminUi.btnDanger} mt-3`}
                        disabled={busyId === item.id || bulkBusy}
                        onClick={() => {
                          const reason = (reasons[item.id] ?? "").trim();
                          if (!reason) {
                            setError(fr ? "Indiquez une raison." : "Enter a reason.");
                            return;
                          }
                          setBusyId(item.id);
                          void rejectUnitMedia(item.id, reason)
                            .then(() => load())
                            .catch((e) =>
                              setError(e instanceof Error ? e.message : "Reject failed")
                            )
                            .finally(() => setBusyId(null));
                        }}
                      >
                        {fr ? "Refuser" : "Reject"}
                      </button>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {selectedCount > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--ml-line)] bg-[var(--ml-card)] p-4 shadow-lg">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold">
              {fr
                ? `${selectedCount} sélectionné${selectedCount > 1 ? "s" : ""}`
                : `${selectedCount} selected`}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={adminUi.btnPrimary}
                disabled={bulkBusy}
                onClick={() => void runBulkApprove(selected)}
              >
                {fr ? `Approuver (${selectedCount})` : `Approve (${selectedCount})`}
              </button>
              <button
                type="button"
                className={adminUi.btnDanger}
                disabled={bulkBusy}
                onClick={() => setRejectOpen(true)}
              >
                {fr ? `Refuser (${selectedCount})` : `Reject (${selectedCount})`}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {rejectOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={fr ? "Raison du refus" : "Reject reason"}
          onClick={() => setRejectOpen(false)}
        >
          <div
            className="w-full bg-[var(--ml-card)] p-5 shadow-xl sm:max-w-md sm:rounded-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="text-lg font-semibold">
              {fr
                ? `Refuser ${selectedCount} élément${selectedCount > 1 ? "s" : ""}`
                : `Reject ${selectedCount} item${selectedCount === 1 ? "" : "s"}`}
            </h2>
            <label className={`${adminUi.fieldLabel} mt-4 block`}>
              {fr ? "Raison du refus" : "Reject reason"}
              <input
                className={`${adminUi.input} mt-1`}
                value={bulkReason}
                onChange={(event) => setBulkReason(event.target.value)}
              />
            </label>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                className={adminUi.btnSecondary}
                disabled={bulkBusy}
                onClick={() => setRejectOpen(false)}
              >
                {fr ? "Annuler" : "Cancel"}
              </button>
              <button
                type="button"
                className={adminUi.btnDanger}
                disabled={bulkBusy}
                onClick={() => void runBulkReject()}
              >
                {fr ? `Refuser (${selectedCount})` : `Reject (${selectedCount})`}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
