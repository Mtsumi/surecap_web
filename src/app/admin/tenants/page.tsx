"use client";

import { useEffect, useState } from "react";
import {
  listTenantDirectoryBuildings,
  listTenantDirectoryItems,
  type TenantDirectoryBuilding,
  type TenantDirectoryItem,
} from "@/lib/adminApi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { adminUi } from "@/lib/adminUi";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { useAdminLocaleContext } from "../AdminLocaleContext";

function phoneHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

function TenantUnitCard({
  item,
  t,
}: {
  item: TenantDirectoryItem;
  t: (key: AdminMessageKey) => string;
}) {
  const phones = item.phones.map((phone) => phone.trim()).filter(Boolean);
  const emails = item.emails.map((email) => email.trim()).filter(Boolean);
  const hasContact = phones.length > 0 || emails.length > 0;

  return (
    <li
      className={`${adminUi.cardPad} grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-[minmax(8rem,0.7fr)_minmax(0,1.3fr)] sm:gap-6`}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">
          {t("tenantsUnitLabel")}
        </p>
        <h2 className="mt-1 break-words text-lg font-bold text-[var(--ml-ink)]">
          {item.unit_number?.trim() || "—"}
        </h2>
        {item.is_vacant ? (
          <span className="mt-2 inline-flex rounded-full border border-[var(--ml-line)] bg-[var(--ml-paper)] px-2.5 py-1 text-xs font-semibold text-[var(--ml-steel)]">
            {t("tenantsVacant")}
          </span>
        ) : null}
      </div>

      <div className="min-w-0 border-t border-[var(--ml-line)] pt-3 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
        <p className="break-words font-semibold text-[var(--ml-ink)]">
          {item.tenant_name?.trim() || (item.is_vacant ? t("tenantsVacant") : "—")}
        </p>
        {hasContact ? (
          <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2">
            {phones.length ? (
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--ml-steel)]">
                  {t("tenantsPhone")}
                </p>
                <ul className="mt-1 space-y-1.5">
                  {phones.map((phone, index) => (
                    <li key={`${phone}-${index}`}>
                      <a
                        className="admin-link inline-flex min-h-11 items-center break-all"
                        href={phoneHref(phone)}
                      >
                        {phone}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {emails.length ? (
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--ml-steel)]">
                  {t("tenantsEmail")}
                </p>
                <ul className="mt-1 space-y-1.5">
                  {emails.map((email, index) => (
                    <li key={`${email}-${index}`}>
                      <a
                        className="admin-link inline-flex min-h-11 max-w-full items-center break-all"
                        href={`mailto:${email}`}
                      >
                        {email}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : item.is_vacant ? null : (
          <p className="mt-2 text-sm text-[var(--ml-steel)]">{t("tenantsContactMissing")}</p>
        )}
      </div>
    </li>
  );
}

export default function TenantDirectoryPage() {
  const { t, locale } = useAdminLocaleContext();
  const [buildings, setBuildings] = useState<TenantDirectoryBuilding[]>([]);
  const [buildingId, setBuildingId] = useState<number | null>(null);
  const [buildingLoading, setBuildingLoading] = useState(true);
  const [buildingError, setBuildingError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<TenantDirectoryItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);

  const regularBuildings = buildings.filter((building) => !building.is_house);
  const houses = buildings.filter((building) => building.is_house);

  useEffect(() => {
    let cancelled = false;
    setBuildingLoading(true);
    setBuildingError(null);
    listTenantDirectoryBuildings()
      .then((rows) => {
        if (cancelled) return;
        setBuildings(rows);
        setBuildingId(
          (current) =>
            current ??
            rows.find((building) => !building.is_house)?.id ??
            rows[0]?.id ??
            null
        );
      })
      .catch((error) => {
        if (!cancelled) {
          setBuildings([]);
          setBuildingError(
            formatAdminFetchError(error, locale, t("tenantsLoadError"))
          );
        }
      })
      .finally(() => {
        if (!cancelled) setBuildingLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [locale, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (buildingId === null) {
      setItems([]);
      setItemsLoading(false);
      return;
    }
    let cancelled = false;
    setItemsLoading(true);
    setItemsError(null);
    listTenantDirectoryItems(buildingId, query)
      .then((rows) => {
        if (!cancelled) setItems(rows);
      })
      .catch((error) => {
        if (!cancelled) {
          setItems([]);
          setItemsError(
            formatAdminFetchError(error, locale, t("tenantsLoadError"))
          );
        }
      })
      .finally(() => {
        if (!cancelled) setItemsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [buildingId, query, locale, t]);

  const countLabel = t("tenantsUnitCount").replace("{count}", String(items.length));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="mb-6">
        <h1 className={adminUi.pageTitle}>{t("tenantsTitle")}</h1>
        <p className={adminUi.pageSubtitle}>{t("tenantsSubtitle")}</p>
      </header>

      <section
        className={`${adminUi.cardPad} grid grid-cols-1 gap-4 sm:grid-cols-2`}
        aria-label={t("tenantsTitle")}
      >
        <label className="block min-w-0">
          <span className="admin-field-label">{t("tenantsBuildingLabel")}</span>
          <select
            className={`${adminUi.input} min-h-12`}
            value={buildingId ?? ""}
            disabled={buildingLoading || buildings.length === 0}
            onChange={(event) => {
              const next = Number(event.target.value);
              setItems([]);
              setBuildingId(Number.isFinite(next) && next > 0 ? next : null);
            }}
          >
            <option value="">
              {buildingLoading
                ? t("tenantsLoadingBuildings")
                : t("tenantsBuildingPlaceholder")}
            </option>
            {regularBuildings.length ? (
              <optgroup label={t("tenantsBuildingsGroup")}>
                {regularBuildings.map((building) => (
                  <option key={building.id} value={building.id}>
                    {building.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
            {houses.length ? (
              <optgroup label={t("tenantsHousesGroup")}>
                {houses.map((building) => (
                  <option key={building.id} value={building.id}>
                    {building.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </label>
        <label className="block min-w-0">
          <span className="admin-field-label">{t("tenantsSearchLabel")}</span>
          <input
            className={`${adminUi.input} min-h-12`}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("tenantsSearchPlaceholder")}
            autoComplete="off"
          />
        </label>
      </section>

      {buildingError ? (
        <p className={`${adminUi.alertError} mt-4`} role="alert">
          {buildingError}
        </p>
      ) : null}
      {itemsError ? (
        <p className={`${adminUi.alertError} mt-4`} role="alert">
          {itemsError}
        </p>
      ) : null}

      <div
        className="mt-5 flex min-h-11 flex-wrap items-center justify-between gap-2"
        aria-live="polite"
      >
        <p className="text-sm font-medium text-[var(--ml-steel)]">
          {itemsLoading
            ? t("tenantsLoading")
            : buildingId !== null && !itemsError
              ? countLabel
              : ""}
        </p>
      </div>

      {buildingLoading || itemsLoading ? (
        <div className={`${adminUi.empty} mt-2`} role="status">
          {buildingLoading ? t("tenantsLoadingBuildings") : t("tenantsLoading")}
        </div>
      ) : buildings.length === 0 && !buildingError ? (
        <div className={`${adminUi.empty} mt-2`}>{t("tenantsNoBuildings")}</div>
      ) : buildingId === null ? (
        <div className={`${adminUi.empty} mt-2`}>{t("tenantsChooseBuilding")}</div>
      ) : itemsError ? null : items.length === 0 ? (
        <div className={`${adminUi.empty} mt-2`}>
          {query ? t("tenantsNoMatches") : t("tenantsNoUnits")}
        </div>
      ) : (
        <ul className="mt-2 space-y-3">
          {items.map((item) => (
            <TenantUnitCard key={item.id} item={item} t={t} />
          ))}
        </ul>
      )}
    </div>
  );
}
