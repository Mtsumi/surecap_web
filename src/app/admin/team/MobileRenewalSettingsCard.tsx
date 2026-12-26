"use client";

import type { AdminMessageKey } from "@/lib/adminI18n";
import { adminUi } from "@/lib/adminUi";
import type {
  RenewalMobileSettingKey,
  RenewalMobileSettings,
} from "@/lib/renewalPilotApi";

const ROWS: {
  key: RenewalMobileSettingKey;
  labelKey: AdminMessageKey;
  helpKey: AdminMessageKey;
}[] = [
  {
    key: "show_rents",
    labelKey: "teamMobileShowRents",
    helpKey: "teamMobileShowRentsHelp",
  },
  {
    key: "letter_pdf",
    labelKey: "teamMobileLetterPdf",
    helpKey: "teamMobileLetterPdfHelp",
  },
  {
    key: "home_card",
    labelKey: "teamMobileHomeCard",
    helpKey: "teamMobileHomeCardHelp",
  },
];

export function MobileRenewalSettingsCard({
  settings,
  savingKey,
  savedKey,
  error,
  t,
  onChange,
}: {
  settings: RenewalMobileSettings;
  savingKey: RenewalMobileSettingKey | null;
  savedKey: RenewalMobileSettingKey | null;
  error: string | null;
  t: (key: AdminMessageKey) => string;
  onChange: (key: RenewalMobileSettingKey, next: boolean) => void;
}) {
  return (
    <section className={`${adminUi.card} mt-6`}>
      <div className={adminUi.cardHeader}>
        <h2 className={adminUi.sectionTitle}>{t("teamMobileRenewalsTitle")}</h2>
        <p className={adminUi.pageSubtitle}>{t("teamMobileRenewalsHelp")}</p>
      </div>
      <div className={`${adminUi.cardPad} space-y-3`}>
        {ROWS.map((row) => (
          <label
            key={row.key}
            className="flex items-start gap-2 text-sm text-[var(--ml-ink)]"
          >
            <input
              type="checkbox"
              checked={settings[row.key]}
              disabled={savingKey === row.key}
              onChange={(e) => onChange(row.key, e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[var(--ml-line)]"
            />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{t(row.labelKey)}</span>
                {savedKey === row.key ? (
                  <span className="text-xs text-[var(--ml-steel)]">
                    {t("teamMobileSaved")}
                  </span>
                ) : null}
              </span>
              <span className="mt-0.5 block text-xs leading-snug text-[var(--ml-steel)]">
                {t(row.helpKey)}
              </span>
            </span>
          </label>
        ))}
        {error ? <p className={adminUi.alertError}>{error}</p> : null}
      </div>
    </section>
  );
}
