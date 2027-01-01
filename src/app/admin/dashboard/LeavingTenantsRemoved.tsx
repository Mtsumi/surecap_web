"use client";

import { useState } from "react";
import { useAdminLocaleContext } from "@/app/admin/AdminLocaleContext";
import { formatAdminDateTime } from "@/lib/adminDateTime";
import { adminUi } from "@/lib/adminUi";
import {
  type RemovedLeavingTenantItem,
  undoLeavingFollowup,
} from "@/lib/renewalPilotApi";

/** Tenants removed in the last 7 days, each with an Undo button. */
export default function LeavingTenantsRemoved({
  items,
  onSaved,
}: {
  items: RemovedLeavingTenantItem[];
  onSaved: () => void;
}) {
  const { t, locale } = useAdminLocaleContext();
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const undo = async (renewalId: number) => {
    setSavingId(renewalId);
    setError(null);
    try {
      await undoLeavingFollowup(renewalId);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("leavingTenantsUndoError"));
    } finally {
      setSavingId(null);
    }
  };

  if (items.length === 0) return null;

  return (
    <div className="border-t border-[var(--ml-border)] bg-[var(--ml-paper)] px-5 py-3.5">
      <h3 className="text-sm font-semibold text-[var(--ml-ink)]">
        {t("leavingTenantsRemovedTitle")}
      </h3>
      <p className="mt-0.5 text-xs text-[var(--ml-steel)]">
        {t("leavingTenantsRemovedHint")}
      </p>
      {error ? <div className={`mt-2 ${adminUi.alertError}`}>{error}</div> : null}
      <ul className="mt-2 divide-y divide-[var(--ml-border)]">
        {items.map((item) => (
          <li
            key={item.renewal_id}
            className="flex items-center justify-between gap-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--ml-ink)]">
                {[item.building_name, item.unit_number].filter(Boolean).join(" · ")}
              </p>
              <p className="text-xs text-[var(--ml-steel)]">
                {[
                  item.tenant_names.join(", "),
                  formatAdminDateTime(item.answered_at, locale),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {item.answer_note ? (
                <p className="mt-1 break-words text-xs text-[var(--ml-steel)]">
                  {item.answer_note}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              disabled={savingId !== null}
              onClick={() => void undo(item.renewal_id)}
              className={`shrink-0 ${adminUi.btnSecondary}`}
            >
              {t("leavingTenantsUndo")}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
