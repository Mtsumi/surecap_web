"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminMe, type AdminUser } from "@/lib/adminApi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { adminUi } from "@/lib/adminUi";
import { listingPhotoUrl } from "@/lib/listingDisplay";
import {
  canAccessMaintenance,
  canAccessRenewalVisits,
  canAccessScheduling,
  canAccessStaffBuildings,
  canManageBuildings,
} from "@/lib/maintenanceAdmin";
import {
  getStaffBuilding,
  isInactiveBuilding,
  listStaffBuildingActivity,
  listStaffBuildingMedia,
  unitStatusKey,
  type StaffActivityItem,
  type StaffBuildingDetail,
  type StaffMedia,
} from "@/lib/staffBuildings";
import { useAdminLocaleContext } from "../../AdminLocaleContext";
import StaffMediaThumb from "../StaffMediaThumb";

type TabKey = "units" | "photos" | "activity";

const UNIT_STATUSES = [
  "occupied",
  "vacant",
  "for_rent",
  "renewal_in_progress",
  "leaving",
] as const;

export default function MyBuildingDetailPage() {
  const params = useParams<{ id: string }>();
  const buildingId = Number(params.id);
  const { t, locale } = useAdminLocaleContext();
  const [me, setMe] = useState<AdminUser | null>(null);
  const [building, setBuilding] = useState<StaffBuildingDetail | null>(null);
  const [media, setMedia] = useState<StaffMedia[]>([]);
  const [activity, setActivity] = useState<StaffActivityItem[]>([]);
  const [tab, setTab] = useState<TabKey>("units");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [pendingOnly, setPendingOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!Number.isFinite(buildingId)) {
      setLoading(false);
      setError(t("myBuildingsLoadError"));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const user = await adminMe();
      setMe(user);
      if (!canAccessStaffBuildings(user)) {
        setBuilding(null);
        return;
      }
      const [detail, photos, events] = await Promise.all([
        getStaffBuilding(buildingId),
        listStaffBuildingMedia(buildingId, pendingOnly),
        listStaffBuildingActivity(buildingId),
      ]);
      setBuilding(detail);
      setMedia(photos);
      setActivity(events);
    } catch (e) {
      setError(formatAdminFetchError(e, locale, t("myBuildingsLoadError")));
    } finally {
      setLoading(false);
    }
  }, [buildingId, locale, pendingOnly, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const units = useMemo(() => {
    const rows = building?.units ?? [];
    if (!statusFilter) return rows;
    return rows.filter((unit) => unit.status === statusFilter);
  }, [building, statusFilter]);

  if (loading && !building) {
    return <p className={adminUi.empty}>{t("loading")}</p>;
  }

  if (!canAccessStaffBuildings(me) || !building) {
    return <p className={adminUi.empty}>{error || t("myBuildingsNoAccess")}</p>;
  }

  const janitorPhone = building.janitor?.phone;

  return (
    <div className="space-y-6">
      <Link href="/admin/my-buildings" className={adminUi.link}>
        {t("myBuildingsBack")}
      </Link>
      {error ? <p className={adminUi.alertError}>{error}</p> : null}

      <div className={`${adminUi.card} overflow-hidden`}>
        {building.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={listingPhotoUrl(building.cover_url)}
            alt=""
            className="h-48 w-full object-cover bg-[var(--ml-paper)]"
          />
        ) : (
          <div className="h-48 bg-[var(--ml-paper)]" />
        )}
        <div className="space-y-3 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h1 className={adminUi.pageTitle}>{building.address}</h1>
              <p className={adminUi.pageSubtitle}>{building.name}</p>
            </div>
            {isInactiveBuilding(building) ? (
              <span className="rounded-md bg-[#e6e8eb] px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">
                {t("myBuildingsInactive")}
              </span>
            ) : null}
          </div>
          {building.janitor?.name || building.janitor?.email ? (
            <p className="text-sm">
              {building.janitor?.name || building.janitor?.email}
              {janitorPhone ? (
                <>
                  {" · "}
                  <a className={adminUi.link} href={`tel:${janitorPhone}`}>
                    {janitorPhone} · {t("myBuildingsCallJanitor")}
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {canAccessScheduling(me) ? (
              <Link href="/admin/scheduling" className={adminUi.btnSecondary}>
                {t("myBuildingsSchedule")}
              </Link>
            ) : null}
            {canAccessMaintenance(me) ? (
              <Link href="/admin/maintenance" className={adminUi.btnSecondary}>
                {t("myBuildingsTickets")}
              </Link>
            ) : null}
            {canAccessRenewalVisits(me) ? (
              <Link href="/admin/renewals/invites" className={adminUi.btnSecondary}>
                {t("myBuildingsInvites")}
              </Link>
            ) : null}
            {canManageBuildings(me) ? (
              <Link href="/admin/buildings" className={adminUi.btnSecondary}>
                {t("myBuildingsManage")}
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["units", "photos", "activity"] as TabKey[]).map((key) => (
          <button
            key={key}
            type="button"
            className={tab === key ? adminUi.chipActive : adminUi.chip}
            onClick={() => setTab(key)}
          >
            {key === "units"
              ? t("myBuildingsTabUnits")
              : key === "photos"
                ? t("myBuildingsTabPhotos")
                : t("myBuildingsTabActivity")}
          </button>
        ))}
      </div>

      {tab === "units" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={!statusFilter ? adminUi.chipActive : adminUi.chip}
              onClick={() => setStatusFilter(null)}
            >
              {t("myBuildingsFilterAll")}
            </button>
            {UNIT_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                className={statusFilter === status ? adminUi.chipActive : adminUi.chip}
                onClick={() => setStatusFilter(status)}
              >
                {t(unitStatusKey(status))}
              </button>
            ))}
          </div>
          <div className={adminUi.tableWrap}>
            <table className={adminUi.table}>
              <thead>
                <tr>
                  <th>{t("myBuildingsUnit")}</th>
                  <th>{t("myBuildingsTenant")}</th>
                  <th>{t("myBuildingsRent")}</th>
                  <th>{t("myBuildingsLeaseEnd")}</th>
                  <th>{t("myBuildingsColStatus")}</th>
                </tr>
              </thead>
              <tbody>
                {units.map((unit) => (
                  <tr key={unit.id}>
                    <td>
                      <Link
                        href={`/admin/my-buildings/unit/${unit.id}`}
                        className={adminUi.link}
                      >
                        {unit.unit_number}
                      </Link>
                    </td>
                    <td>{unit.tenant_name || t("myBuildingsStatusVacant")}</td>
                    <td>
                      {unit.rent != null
                        ? `${unit.rent} ${t("myBuildingsRentSuffix")}`
                        : t("myBuildingsNotSet")}
                    </td>
                    <td>{unit.lease_end || t("myBuildingsNotSet")}</td>
                    <td>{t(unitStatusKey(unit.status))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === "photos" ? (
        <div className="space-y-4">
          <button
            type="button"
            className={pendingOnly ? adminUi.chipActive : adminUi.chip}
            onClick={() => setPendingOnly((value) => !value)}
          >
            {t("myBuildingsPendingApproval")}
            {building.pending_media_count
              ? ` (${building.pending_media_count})`
              : ""}
          </button>
          {media.length === 0 ? (
            <p className={adminUi.empty}>{t("myBuildingsPhotosEmpty")}</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              {media.map((item) => (
                <Link
                  key={item.id}
                  href={`/admin/my-buildings/unit/${item.unit_id}`}
                  className={`${adminUi.card} overflow-hidden p-2`}
                >
                  <StaffMediaThumb item={item} playLabel={t("myBuildingsVideoPlay")} />
                  <p className="mt-2 text-xs text-[var(--ml-steel)]">
                    {item.unit_number} · {t(
                      item.status === "approved"
                        ? "myBuildingsMediaApproved"
                        : item.status === "rejected"
                          ? "myBuildingsMediaRejected"
                          : "myBuildingsMediaPending"
                    )}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === "activity" ? (
        activity.length === 0 ? (
          <p className={adminUi.empty}>{t("myBuildingsActivityEmpty")}</p>
        ) : (
          <ul className={adminUi.list}>
            {activity.map((item) => {
              const href = item.ticket_id
                ? `/admin/maintenance/${item.ticket_id}`
                : item.renewal_id && me?.is_super_admin
                  ? `/admin/renewals?renewal=${item.renewal_id}`
                  : null;
              const body = (
                <>
                  <p className="font-semibold">{item.title}</p>
                  <p className="text-sm text-[var(--ml-steel)]">
                    {item.unit_number ? `${item.unit_number} · ` : ""}
                    {new Date(item.at).toLocaleString(locale === "fr" ? "fr-CA" : "en-CA")}
                  </p>
                </>
              );
              return (
                <li key={`${item.kind}-${item.id}`} className={`${adminUi.card} p-4`}>
                  {href ? (
                    <Link href={href} className="block">
                      {body}
                    </Link>
                  ) : (
                    body
                  )}
                </li>
              );
            })}
          </ul>
        )
      ) : null}
    </div>
  );
}
