"use client";

import type { AdminMessageKey } from "@/lib/adminI18n";
import { adminUi } from "@/lib/adminUi";

export function RenewalVisitsSwitch({
  enabled,
  saving,
  error,
  t,
  onChange,
}: {
  enabled: boolean;
  saving: boolean;
  error: string | null;
  t: (key: AdminMessageKey) => string;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="flex items-start gap-2 text-sm text-[var(--ml-ink)]">
        <input
          type="checkbox"
          checked={enabled}
          disabled={saving}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-[var(--ml-line)]"
        />
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{t("teamRenewalVisits")}</span>
            <span className="text-xs text-[var(--ml-steel)]">
              {enabled ? t("teamRenewalVisitsOn") : t("teamRenewalVisitsOff")}
            </span>
          </span>
          <span className="mt-0.5 block text-xs leading-snug text-[var(--ml-steel)]">
            {t("teamRenewalVisitsHint")}
          </span>
        </span>
      </label>
      {error ? <p className={adminUi.alertError}>{error}</p> : null}
    </div>
  );
}
