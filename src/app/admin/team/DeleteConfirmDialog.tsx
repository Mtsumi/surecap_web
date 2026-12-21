"use client";

import { useState } from "react";
import { AdminUser, deleteAdminUser } from "@/lib/adminApi";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import type { Locale } from "@/lib/i18n";
import { TeamModalShell } from "./TeamShared";

export function DeleteConfirmDialog({
  user,
  t,
  locale,
  onClose,
  onDeleted,
}: {
  user: AdminUser;
  t: (key: AdminMessageKey) => string;
  locale: Locale;
  onClose: () => void;
  onDeleted: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAdminUser(user.id);
      await onDeleted();
      onClose();
    } catch (err) {
      setError(formatAdminFetchError(err, locale, t("teamError")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <TeamModalShell
      title={t("teamDeleteTitle")}
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className={adminUi.btnSecondary}
            onClick={onClose}
            disabled={busy}
          >
            {t("teamCancel")}
          </button>
          <button
            type="button"
            className={adminUi.btnDanger}
            disabled={busy}
            onClick={() => void confirm()}
          >
            {busy ? t("loading") : t("teamDeleteConfirmBtn")}
          </button>
        </div>
      }
    >
      {error ? <p className={`${adminUi.alertError} mb-4`}>{error}</p> : null}
      <p className="text-sm text-[var(--ml-ink)]">
        {t("teamDeleteConfirm").replace("{email}", user.email)}
      </p>
      <p className="mt-3 text-sm text-[var(--ml-steel)]">{t("teamDeleteHint")}</p>
    </TeamModalShell>
  );
}
