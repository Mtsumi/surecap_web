"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { adminMe, type AdminUser } from "@/lib/adminApi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { adminUi } from "@/lib/adminUi";
import { canAccessStaffBuildings } from "@/lib/maintenanceAdmin";
import {
  getStaffUnit,
  mediaStatusKey,
  unitStatusKey,
  uploadStaffUnitMedia,
  videoExceedsLimit,
  type StaffUnitDetail,
} from "@/lib/staffBuildings";
import { useAdminLocaleContext } from "../../../AdminLocaleContext";
import StaffMediaThumb from "../../StaffMediaThumb";

export default function MyBuildingUnitPage() {
  const params = useParams<{ unitId: string }>();
  const unitId = Number(params.unitId);
  const { t, locale } = useAdminLocaleContext();
  const inputRef = useRef<HTMLInputElement>(null);
  const [me, setMe] = useState<AdminUser | null>(null);
  const [unit, setUnit] = useState<StaffUnitDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!Number.isFinite(unitId)) {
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
        setUnit(null);
        return;
      }
      setUnit(await getStaffUnit(unitId));
    } catch (e) {
      setError(formatAdminFetchError(e, locale, t("myBuildingsLoadError")));
    } finally {
      setLoading(false);
    }
  }, [locale, t, unitId]);

  useEffect(() => {
    void load();
  }, [load]);

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    const tooBig = list.find((file) => videoExceedsLimit(file));
    if (tooBig) {
      setError(t("myBuildingsVideoLimit"));
      return;
    }
    setUploading(true);
    setError(null);
    try {
      for (const file of list) {
        await uploadStaffUnitMedia(unitId, file);
      }
      await load();
    } catch (e) {
      setError(formatAdminFetchError(e, locale, t("myBuildingsLoadError")));
    } finally {
      setUploading(false);
    }
  };

  if (loading && !unit) {
    return <p className={adminUi.empty}>{t("loading")}</p>;
  }

  if (!canAccessStaffBuildings(me) || !unit) {
    return <p className={adminUi.empty}>{error || t("myBuildingsNoAccess")}</p>;
  }

  return (
    <div className="space-y-6">
      <Link href={`/admin/my-buildings/${unit.building_id}`} className={adminUi.link}>
        {t("myBuildingsBack")}
      </Link>
      {error ? <p className={adminUi.alertError}>{error}</p> : null}

      <div>
        <p className="text-sm text-[var(--ml-steel)]">{unit.building_address}</p>
        <h1 className={adminUi.pageTitle}>
          {t("myBuildingsUnit")} {unit.unit_number}
        </h1>
        <p className="mt-1 text-sm font-semibold">{t(unitStatusKey(unit.status))}</p>
      </div>

      <section className={adminUi.cardPad}>
        <h2 className={adminUi.sectionTitle}>
          {unit.tenant.name || t("myBuildingsStatusVacant")}
        </h2>
        <div className="mt-3 space-y-2 text-sm">
          {unit.tenant.phones.map((phone) => (
            <p key={phone} className="flex flex-wrap gap-3">
              <a className={adminUi.link} href={`tel:${phone}`}>
                {t("myBuildingsCall")} {phone}
              </a>
              <a className={adminUi.link} href={`sms:${phone}`}>
                {t("myBuildingsSms")}
              </a>
            </p>
          ))}
          {unit.tenant.emails.map((email) => (
            <p key={email}>
              <a className={adminUi.link} href={`mailto:${email}`}>
                {t("myBuildingsEmail")} {email}
              </a>
            </p>
          ))}
        </div>
      </section>

      <section className={`${adminUi.cardPad} space-y-2 text-sm`}>
        <p>
          {t("myBuildingsRent")}:{" "}
          {unit.rent != null
            ? `${unit.rent} ${t("myBuildingsRentSuffix")}`
            : t("myBuildingsNotSet")}
        </p>
        {unit.new_rent != null ? (
          <p>
            {t("myBuildingsNewRent")}: {unit.new_rent} {t("myBuildingsRentSuffix")}
          </p>
        ) : null}
        <p>
          {t("myBuildingsLeaseStart")}: {unit.lease_start || t("myBuildingsNotSet")}
        </p>
        <p>
          {t("myBuildingsLeaseEnd")}: {unit.lease_end || t("myBuildingsNotSet")}
        </p>
        {unit.renewal ? (
          me?.is_super_admin ? (
            <Link
              href={`/admin/renewals?renewal=${unit.renewal.id}`}
              className={adminUi.link}
            >
              {unit.renewal.status_label}
            </Link>
          ) : (
            <p>{unit.renewal.status_label}</p>
          )
        ) : null}
        {unit.for_rent && unit.listing_url ? (
          <p>
            <a className={adminUi.link} href={unit.listing_url} target="_blank" rel="noreferrer">
              {t("myBuildingsViewListing")}
            </a>
          </p>
        ) : unit.for_rent ? (
          <p>{t("myBuildingsStatusForRent")}</p>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className={adminUi.sectionTitle}>{t("myBuildingsOpenTicketsTitle")}</h2>
        {unit.open_tickets.length === 0 ? (
          <p className="text-sm text-[var(--ml-steel)]">{t("myBuildingsNotSet")}</p>
        ) : (
          <ul className="space-y-2">
            {unit.open_tickets.map((ticket) => (
              <li key={ticket.id} className={`${adminUi.card} p-4`}>
                <Link href={`/admin/maintenance/${ticket.id}`} className={adminUi.link}>
                  {ticket.title}
                </Link>
                <p className="text-sm text-[var(--ml-steel)]">{ticket.status}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className={adminUi.sectionTitle}>{t("myBuildingsUpcomingVisits")}</h2>
        {unit.upcoming_visits.length === 0 ? (
          <p className="text-sm text-[var(--ml-steel)]">{t("myBuildingsNoVisit")}</p>
        ) : (
          <ul className="space-y-2">
            {unit.upcoming_visits.map((visit) => {
              const href = visit.ticket_id
                ? `/admin/maintenance/${visit.ticket_id}`
                : visit.renewal_id && me?.is_super_admin
                  ? `/admin/renewals?renewal=${visit.renewal_id}`
                  : null;
              return (
                <li key={`${visit.kind}-${visit.id}`} className={`${adminUi.card} p-4`}>
                  {href ? (
                    <Link href={href} className={adminUi.link}>
                      {visit.title}
                    </Link>
                  ) : (
                    <p className="font-semibold">{visit.title}</p>
                  )}
                  <p className="text-sm text-[var(--ml-steel)]">
                    {new Date(visit.starts_at).toLocaleString(
                      locale === "fr" ? "fr-CA" : "en-CA"
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className={adminUi.sectionTitle}>{t("myBuildingsPhotos")}</h2>
        <div
          className={`${adminUi.cardPad} border-dashed ${
            dragOver ? "border-[var(--ml-ink)]" : ""
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            void uploadFiles(event.dataTransfer.files);
          }}
        >
          <p className="text-sm text-[var(--ml-steel)]">{t("myBuildingsDropHint")}</p>
          <p className="mt-1 text-sm text-[var(--ml-steel)]">{t("myBuildingsVideoLimit")}</p>
          <input
            ref={inputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(event) => {
              if (event.target.files) void uploadFiles(event.target.files);
              event.target.value = "";
            }}
          />
          <button
            type="button"
            className={`${adminUi.btnPrimary} mt-3`}
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? t("myBuildingsUploading") : t("myBuildingsAddMedia")}
          </button>
        </div>
        {unit.media.length === 0 ? (
          <p className={adminUi.empty}>{t("myBuildingsPhotosEmpty")}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {unit.media.map((item) => (
              <article key={item.id} className={`${adminUi.card} overflow-hidden p-2`}>
                <StaffMediaThumb item={item} playLabel={t("myBuildingsVideoPlay")} />
                <p className="mt-2 text-xs text-[var(--ml-steel)]">
                  {t(mediaStatusKey(item.status))}
                  {item.status === "rejected" && item.reject_reason
                    ? `: ${item.reject_reason}`
                    : ""}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
