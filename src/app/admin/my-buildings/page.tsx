"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { adminMe, type AdminUser } from "@/lib/adminApi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { adminUi } from "@/lib/adminUi";
import { listingPhotoUrl } from "@/lib/listingDisplay";
import {
  canAccessStaffBuildings,
  canManageBuildings,
  staffBuildingsShowSearch,
} from "@/lib/maintenanceAdmin";
import {
  isInactiveBuilding,
  listStaffBuildings,
  type StaffBuildingCard,
} from "@/lib/staffBuildings";
import { canApproveUnitMedia } from "@/lib/unitMediaAdmin";
import { useAdminLocaleContext } from "../AdminLocaleContext";

function formatVisit(iso: string | null, empty: string, locale: "fr" | "en"): string {
  if (!iso) return empty;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return empty;
  return date.toLocaleString(locale === "fr" ? "fr-CA" : "en-CA");
}

export default function MyBuildingsPage() {
  const { t, locale } = useAdminLocaleContext();
  const [me, setMe] = useState<AdminUser | null>(null);
  const [buildings, setBuildings] = useState<StaffBuildingCard[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const user = await adminMe();
      setMe(user);
      if (!canAccessStaffBuildings(user)) {
        setBuildings([]);
        return;
      }
      setBuildings(await listStaffBuildings(query));
    } catch (e) {
      setBuildings([]);
      setError(formatAdminFetchError(e, locale, t("myBuildingsLoadError")));
    } finally {
      setLoading(false);
    }
  }, [locale, query, t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && buildings.length === 0) {
    return <p className={adminUi.empty}>{t("loading")}</p>;
  }

  if (!canAccessStaffBuildings(me)) {
    return <p className={adminUi.empty}>{t("myBuildingsNoAccess")}</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className={adminUi.pageTitle}>{t("myBuildingsTitle")}</h1>
          <p className={adminUi.pageSubtitle}>{t("myBuildingsSubtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canApproveUnitMedia(me) ? (
            <Link href="/admin/unit-media" className={adminUi.btnSecondary}>
              {t("myBuildingsApprovals")}
            </Link>
          ) : null}
          {canManageBuildings(me) ? (
            <Link href="/admin/buildings" className={adminUi.btnSecondary}>
              {t("myBuildingsManage")}
            </Link>
          ) : null}
        </div>
      </div>

      {staffBuildingsShowSearch(me) ? (
        <input
          className={adminUi.input}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("myBuildingsSearch")}
        />
      ) : null}

      {error ? <p className={adminUi.alertError}>{error}</p> : null}

      {buildings.length === 0 ? (
        <p className={adminUi.empty}>{t("myBuildingsEmpty")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {buildings.map((building) => (
            <Link
              key={building.id}
              href={`/admin/my-buildings/${building.id}`}
              className={`${adminUi.card} overflow-hidden transition hover:border-[var(--ml-ink)]`}
            >
              {building.cover_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={listingPhotoUrl(building.cover_url)}
                  alt=""
                  className="h-36 w-full object-cover bg-[var(--ml-paper)]"
                />
              ) : (
                <div className="h-36 bg-[var(--ml-paper)]" />
              )}
              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{building.address}</p>
                    <p className="text-sm text-[var(--ml-steel)]">{building.name}</p>
                  </div>
                  {isInactiveBuilding(building) ? (
                    <span className="rounded-md bg-[#e6e8eb] px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">
                      {t("myBuildingsInactive")}
                    </span>
                  ) : null}
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-[var(--ml-steel)]">{t("myBuildingsOccupied")}</dt>
                    <dd className="font-semibold">{building.occupied_count}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ml-steel)]">{t("myBuildingsVacantRent")}</dt>
                    <dd className="font-semibold">{building.vacant_or_for_rent_count}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ml-steel)]">{t("myBuildingsOpenTickets")}</dt>
                    <dd className="font-semibold">{building.open_ticket_count}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ml-steel)]">{t("myBuildingsRenewals")}</dt>
                    <dd className="font-semibold">{building.renewals_in_progress_count}</dd>
                  </div>
                </dl>
                <p className="text-sm text-[var(--ml-steel)]">
                  {t("myBuildingsNextVisit")}:{" "}
                  {formatVisit(building.next_visit_at, t("myBuildingsNoVisit"), locale)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
