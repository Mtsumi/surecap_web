"use client";

import { useState } from "react";
import { useAdminLocaleContext } from "@/app/admin/AdminLocaleContext";
import { adminUi } from "@/lib/adminUi";
import { LEAVING_FOLLOWUP_OPTIONS } from "@/lib/leavingFollowup";
import {
  type LeavingFollowupAnswer,
  postLeavingFollowup,
} from "@/lib/renewalPilotApi";

/** Lets the janitor record what a leaving tenant said one month later. */
export default function LeavingFollowupActions({
  renewalId,
  onSaved,
}: {
  renewalId: number;
  onSaved: () => void;
}) {
  const { t } = useAdminLocaleContext();
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (answer: LeavingFollowupAnswer) => {
    setSaving(true);
    setError(null);
    try {
      await postLeavingFollowup(renewalId, answer, note);
      setNote("");
      setSaving(false);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("leavingFollowupError"));
      setSaving(false);
    }
  };

  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs font-medium text-[var(--ml-ink)]">
        {t("leavingFollowupQuestion")}
      </p>
      <input
        type="text"
        value={note}
        maxLength={1000}
        disabled={saving}
        onChange={(e) => setNote(e.target.value)}
        aria-label={t("leavingFollowupNote")}
        placeholder={t("leavingFollowupNote")}
        className={adminUi.input}
      />
      <div className="flex flex-wrap gap-2">
        {LEAVING_FOLLOWUP_OPTIONS.map((option) => (
          <button
            key={option.answer}
            type="button"
            disabled={saving}
            onClick={() => void save(option.answer)}
            className={adminUi.btnSecondary}
          >
            {t(option.labelKey)}
          </button>
        ))}
      </div>
      {error ? <div className={adminUi.alertError}>{error}</div> : null}
    </div>
  );
}
