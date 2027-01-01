"use client";

import Link from "next/link";
import { useAdminLocaleContext } from "@/app/admin/AdminLocaleContext";
import { formatAdminDateTime } from "@/lib/adminDateTime";
import { adminUi } from "@/lib/adminUi";
import { leavingAnswerLabelKey } from "@/lib/leavingFollowup";
import type {
  LeavingTenantItem,
  RemovedLeavingTenantItem,
} from "@/lib/renewalPilotApi";
import LeavingFollowupActions from "./LeavingFollowupActions";
import LeavingTenantsRemoved from "./LeavingTenantsRemoved";

/** Leaving tenants to follow up with. Super admins read it; janitors also answer. */
export default function LeavingTenantsSection({
  items,
  removed,
  isSuperAdmin,
  onSaved,
}: {
  items: LeavingTenantItem[];
  removed: RemovedLeavingTenantItem[];
  isSuperAdmin: boolean;
  onSaved: () => void;
}) {
  const { t, locale } = useAdminLocaleContext();

  return (
    <section id="leaving-tenants" className={adminUi.card}>
      <div className={adminUi.cardHeader}>
        <h2 className="text-base font-semibold text-[var(--ml-ink)]">
          {t("leavingTenantsTitle")}
          <span className="ml-2 rounded-full bg-[var(--ml-paper)] px-2 py-0.5 text-xs font-semibold text-[var(--ml-steel)]">
            {items.length}
          </span>
        </h2>
        <p className="mt-0.5 text-xs text-[var(--ml-steel)]">
          {t(isSuperAdmin ? "leavingTenantsHintSuper" : "leavingTenantsHint")}
        </p>
      </div>

      {items.length === 0 ? (
        <div className="px-5 py-6 text-sm text-[var(--ml-steel)]">
          {t("leavingTenantsEmpty")}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--ml-border)]">
          {items.map((item) => {
            const answerKey = leavingAnswerLabelKey(item.answer);
            const answeredAt = formatAdminDateTime(item.answered_at, locale);
            const remindedAt = formatAdminDateTime(item.last_reminder_at, locale);
            return (
              <li key={item.renewal_id} className="px-5 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--ml-ink)]">
                      {[item.building_name, item.unit_number]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {item.tenant_names.length > 0 ? (
                      <p className="text-sm text-[var(--ml-ink)]">
                        {item.tenant_names.join(", ")}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-[var(--ml-steel)]">
                      {t("dashboardColLeaseEnd")}: {item.lease_end ?? "-"}
                      {remindedAt
                        ? ` · ${t("leavingTenantsLastReminder")}: ${remindedAt}`
                        : ""}
                    </p>
                    <p className="mt-1 text-xs text-[var(--ml-ink)]">
                      {t("leavingTenantsLastAnswer")}:{" "}
                      <strong>
                        {t(answerKey ?? "leavingTenantsNoAnswer")}
                      </strong>
                      {answerKey && answeredAt ? ` · ${answeredAt}` : ""}
                    </p>
                    {item.answer_note ? (
                      <p className="mt-1 break-words text-xs text-[var(--ml-steel)]">
                        {item.answer_note}
                      </p>
                    ) : null}
                  </div>
                  {isSuperAdmin ? (
                    <Link
                      href={`/admin/renewals?renewal=${item.renewal_id}`}
                      className="shrink-0 rounded-md border border-[var(--ml-border)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ml-ink)] transition hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent)]"
                    >
                      {t("dashboardOpenRenewal")}
                    </Link>
                  ) : null}
                </div>
                {isSuperAdmin ? null : (
                  <LeavingFollowupActions
                    renewalId={item.renewal_id}
                    onSaved={onSaved}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      <LeavingTenantsRemoved items={removed} onSaved={onSaved} />
    </section>
  );
}
