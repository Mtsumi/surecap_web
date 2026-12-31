"use client";

import { useCallback, useEffect, useState } from "react";
import { adminMe, type AdminUser } from "@/lib/adminApi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { adminUi } from "@/lib/adminUi";
import {
  approveUnitMedia,
  canApproveUnitMedia,
  fetchStaffMediaBlob,
  listPendingUnitMedia,
  rejectUnitMedia,
  type StaffMedia,
} from "@/lib/unitMediaAdmin";
import { useAdminLocaleContext } from "../AdminLocaleContext";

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
    <div className="space-y-6">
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
      {error ? <p className={adminUi.alertError}>{error}</p> : null}
      {rows.length === 0 ? (
        <p className={adminUi.empty}>
          {fr ? "Aucune photo en attente." : "No photos waiting for approval."}
        </p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {rows.map((item) => (
            <article key={item.id} className={adminUi.cardPad}>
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
                  disabled={busyId === item.id}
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
                disabled={busyId === item.id}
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
      )}
    </div>
  );
}
