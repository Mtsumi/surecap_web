"use client";

import { useAdminCopy } from "@/app/admin/AdminLocaleContext";
import type { AdminMessageKey } from "@/lib/adminI18n";
import {
  creditCheckGaps,
  type CreditCheckMissingKey,
  type DueDiligenceMember,
  type JanitorReviewChecklist,
} from "@/lib/janitorChecklist";

const MISSING_LABEL: Record<CreditCheckMissingKey, AdminMessageKey> = {
  identity: "reviewCreditMissingIdentity",
  called_employer: "reviewCreditMissingEmployer",
  called_landlord: "reviewCreditMissingLandlord",
  checked_social: "reviewCreditMissingSocial",
};

export default function CreditCheckReadyHint({
  checklist,
  members,
  identityReady,
  checklistComplete,
  requestError,
}: {
  checklist: JanitorReviewChecklist;
  members: DueDiligenceMember[];
  identityReady: boolean;
  checklistComplete: boolean;
  requestError?: string | null;
}) {
  const { t } = useAdminCopy();
  const gaps = creditCheckGaps(checklist, members);
  const blocked = !identityReady || !checklistComplete;

  if (!blocked && !requestError) return null;

  return (
    <div className="mt-2 space-y-1 text-sm text-[var(--ml-steel)]">
      {blocked && !identityReady ? <p>{t("reviewCreditNeedIdentity")}</p> : null}
      {blocked && identityReady && !checklistComplete ? (
        <p>{t("reviewCreditNeedChecklist")}</p>
      ) : null}
      {blocked && gaps.length > 0 ? (
        <ul className="list-disc space-y-0.5 pl-5">
          {gaps.map((gap) => (
            <li key={gap.memberId}>
              {t("reviewCreditMissingFor")
                .replace("{name}", gap.name)
                .replace(
                  "{items}",
                  gap.missing.map((key) => t(MISSING_LABEL[key])).join(", ")
                )}
            </li>
          ))}
        </ul>
      ) : null}
      {requestError ? (
        <p className="admin-alert admin-alert-error mt-2">{requestError}</p>
      ) : null}
    </div>
  );
}
