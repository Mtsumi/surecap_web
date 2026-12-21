"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  adminMe,
  listBuildingsAdmin,
  listMaintenanceBills,
  listMaintenanceWorkers,
  setMaintenanceBillReviewed,
} from "@/lib/adminApi";
import type {
  BuildingAdmin,
  MaintenanceBillReceipt,
  MaintenanceWorker,
} from "@/lib/adminApi";
import { useAdminLocaleContext } from "../../AdminLocaleContext";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { fetchMaintenanceAttachmentBlob } from "@/lib/maintenanceFiles";
import type { AdminMessageKey } from "@/lib/adminI18n";
import {
  HidePracticeFilter,
  PracticeDataBadge,
} from "../../components/PracticeDataBadge";

const PAGE_SIZE = 50;
type ReviewFilter = "all" | "needs_review" | "reviewed";

function formatTemplate(template: string, values: Record<string, string | number>) {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.split(`{${key}}`).join(String(value)),
    template
  );
}

function formatDate(value: string | null, locale: "en" | "fr") {
  if (!value) return "—";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = dateOnly
    ? (() => {
        const parts = value.split("-").map(Number);
        return new Date(parts[0], parts[1] - 1, parts[2]);
      })()
    : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}

function formatMoney(amount: number, currency: string, locale: "en" | "fr") {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "CAD",
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency || "CAD"}`;
  }
}

function BillReceiptPreview({
  bill,
  locale,
  t,
}: {
  bill: MaintenanceBillReceipt | null;
  locale: "en" | "fr";
  t: (key: AdminMessageKey) => string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bill) {
      setUrl(null);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    setLoading(true);
    setError(null);
    fetchMaintenanceAttachmentBlob(bill.ticket_id, bill.id)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch((cause) => {
        if (!cancelled) {
          setUrl(null);
          setError(formatAdminFetchError(cause, locale, t("maintenanceBillsLoadingError")));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [bill, locale, t]);

  if (!bill) {
    return (
      <div className="flex min-h-44 items-center justify-center rounded-xl border border-dashed border-[var(--ml-line)] p-6 text-center text-sm text-[var(--ml-steel)]">
        {t("maintenanceBillsSelectReceipt")}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--ml-line)] bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--ml-line)] px-4 py-3">
        <h2 className="min-w-0 truncate font-semibold text-[var(--ml-ink)]">
          {t("maintenanceBillsReceipt")}: {bill.filename}
        </h2>
        <a
          href={url ?? undefined}
          target="_blank"
          rel="noreferrer"
          className={adminUi.link}
          aria-disabled={!url}
        >
          {t("maintenancePhotoView")}
        </a>
      </div>
      <div className="flex min-h-64 items-center justify-center bg-[var(--ml-paper)] p-2 sm:min-h-80">
        {loading ? (
          <p className="text-sm text-[var(--ml-steel)]">{t("loading")}</p>
        ) : error ? (
          <p className="text-sm text-red-700">{error}</p>
        ) : url && bill.content_type.startsWith("image/") ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={bill.filename} className="max-h-[70vh] max-w-full rounded object-contain" />
        ) : url && bill.content_type === "application/pdf" ? (
          <iframe
            title={bill.filename}
            src={url}
            className="h-[65vh] min-h-64 w-full rounded bg-white"
          />
        ) : (
          <p className="px-4 text-center text-sm text-[var(--ml-steel)]">
            {t("maintenanceBillsPreviewUnavailable")}
          </p>
        )}
      </div>
    </div>
  );
}

export default function MaintenanceBillsPage() {
  const { t, locale } = useAdminLocaleContext();
  const [isSuper, setIsSuper] = useState<boolean | null>(null);
  const [workers, setWorkers] = useState<MaintenanceWorker[]>([]);
  const [buildings, setBuildings] = useState<BuildingAdmin[]>([]);
  const [workerId, setWorkerId] = useState<number | "">("");
  const [buildingId, setBuildingId] = useState<number | "">("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("needs_review");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isNarrowScreen, setIsNarrowScreen] = useState(false);
  const [items, setItems] = useState<MaintenanceBillReceipt[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [hidePractice, setHidePractice] = useState(false);
  const closeDetailsButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)");
    const updateNarrowScreen = () => setIsNarrowScreen(media.matches);
    updateNarrowScreen();
    media.addEventListener("change", updateNarrowScreen);
    return () => media.removeEventListener("change", updateNarrowScreen);
  }, []);

  useEffect(() => {
    let cancelled = false;
    adminMe()
      .then(async (user) => {
        if (cancelled) return;
        if (!user.is_super_admin) {
          setIsSuper(false);
          setLoading(false);
          return;
        }
        setIsSuper(true);
        const [workerRows, buildingRows] = await Promise.all([
          listMaintenanceWorkers(),
          listBuildingsAdmin(),
        ]);
        if (!cancelled) {
          setWorkers(workerRows);
          setBuildings(buildingRows);
        }
      })
      .catch((cause) => {
        if (!cancelled) {
          setIsSuper(false);
          setError(formatAdminFetchError(cause, locale, t("maintenanceBillsLoadingError")));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [locale, t]);

  const loadBills = useCallback(async () => {
    if (isSuper !== true) return;
    setLoading(true);
    setError(null);
    try {
      const page = await listMaintenanceBills({
        ...(workerId !== "" ? { worker_id: workerId } : {}),
        ...(buildingId !== "" ? { building_id: buildingId } : {}),
        ...(reviewFilter !== "all" ? { reviewed: reviewFilter === "reviewed" } : {}),
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
        ...(hidePractice ? { hide_contest_test: true } : {}),
        limit: PAGE_SIZE,
        offset,
      });
      if (page.items.length === 0 && page.total > 0 && offset >= page.total) {
        setOffset(Math.floor((page.total - 1) / PAGE_SIZE) * PAGE_SIZE);
        return;
      }
      setItems(page.items);
      setTotal(page.total);
      setSelectedId((current) =>
        page.items.some((item) => item.id === current) ? current : page.items[0]?.id ?? null
      );
    } catch (cause) {
      setItems([]);
      setTotal(0);
      setError(formatAdminFetchError(cause, locale, t("maintenanceBillsLoadingError")));
    } finally {
      setLoading(false);
    }
  }, [buildingId, dateFrom, dateTo, hidePractice, isSuper, locale, offset, reviewFilter, t, workerId]);

  useEffect(() => {
    void loadBills();
  }, [loadBills]);

  const selected = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId]
  );

  useEffect(() => {
    if (!mobileDetailOpen || !isNarrowScreen) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileDetailOpen(false);
    };
    document.body.style.overflow = "hidden";
    closeDetailsButtonRef.current?.focus();
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [isNarrowScreen, mobileDetailOpen]);

  const onReview = async (bill: MaintenanceBillReceipt) => {
    if (busyId !== null) return;
    setBusyId(bill.id);
    setError(null);
    setMessage(null);
    try {
      await setMaintenanceBillReviewed(bill.id, !bill.reviewed_at);
      setMessage(t("maintenanceBillsReviewSaved"));
      await loadBills();
    } catch (cause) {
      setError(formatAdminFetchError(cause, locale, t("maintenanceBillsReviewError")));
    } finally {
      setBusyId(null);
    }
  };

  if (isSuper === false) {
    return (
      <div>
        <Link href="/admin/maintenance" className={adminUi.link}>
          {t("maintenanceBack")}
        </Link>
        <p className={`${adminUi.alertError} mt-4`}>
          {error || t("maintenanceBillsAccessDenied")}
        </p>
      </div>
    );
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  return (
    <div>
      <nav aria-label={t("maintenanceTitle")} className="mb-5 flex gap-2">
        <Link href="/admin/maintenance" className={adminUi.btnSecondary}>
          {t("maintenanceTicketsTab")}
        </Link>
        <span className={adminUi.btnPrimary} aria-current="page">
          {t("maintenanceBillsTab")}
        </span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className={adminUi.pageTitle}>{t("maintenanceBillsTitle")}</h1>
          <p className={adminUi.pageSubtitle}>{t("maintenanceBillsSubtitle")}</p>
        </div>
        <p className="text-sm text-[var(--ml-steel)]">
          {formatTemplate(t("maintenanceBillsCount"), { count: total })}
        </p>
      </div>

      <HidePracticeFilter
        checked={hidePractice}
        onChange={(next) => {
          setHidePractice(next);
          setOffset(0);
        }}
        t={t}
      />

      <button
        type="button"
        className={`${adminUi.btnSecondary} mt-4`}
        aria-expanded={filtersOpen}
        aria-controls="maintenance-bill-filters"
        onClick={() => setFiltersOpen((open) => !open)}
      >
        {filtersOpen ? t("maintenanceBillsHideFilters") : t("maintenanceBillsFilters")}
      </button>
      {filtersOpen ? (
        <section
          id="maintenance-bill-filters"
          aria-label={t("maintenanceBillsTitle")}
          className="mt-3 rounded-xl border border-[var(--ml-line)] bg-white p-4"
        >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-sm text-[var(--ml-steel)]">
            {t("maintenanceBillsWorker")}
            <select
              className={`${adminUi.input} mt-1`}
              value={workerId}
              onChange={(event) => {
                setWorkerId(event.target.value ? Number(event.target.value) : "");
                setOffset(0);
              }}
            >
              <option value="">{t("maintenanceBillsAnyWorker")}</option>
              {workers.map((worker) => (
                <option key={worker.id} value={worker.id}>
                  {worker.display_name?.trim() || worker.email}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-[var(--ml-steel)]">
            {t("maintenanceBillsBuilding")}
            <select
              className={`${adminUi.input} mt-1`}
              value={buildingId}
              onChange={(event) => {
                setBuildingId(event.target.value ? Number(event.target.value) : "");
                setOffset(0);
              }}
            >
              <option value="">{t("maintenanceBillsAnyBuilding")}</option>
              {buildings.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-[var(--ml-steel)]">
            {t("maintenanceBillsReviewFilter")}
            <select
              className={`${adminUi.input} mt-1`}
              value={reviewFilter}
              onChange={(event) => {
                setReviewFilter(event.target.value as ReviewFilter);
                setOffset(0);
              }}
            >
              <option value="needs_review">{t("maintenanceBillsNeedsReview")}</option>
              <option value="reviewed">{t("maintenanceBillsReviewed")}</option>
              <option value="all">{t("maintenanceBillsAll")}</option>
            </select>
          </label>
          <label className="text-sm text-[var(--ml-steel)]">
            {t("maintenanceBillsDateFrom")}
            <input
              type="date"
              className={`${adminUi.input} mt-1`}
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setOffset(0);
              }}
            />
          </label>
          <label className="text-sm text-[var(--ml-steel)]">
            {t("maintenanceBillsDateTo")}
            <input
              type="date"
              className={`${adminUi.input} mt-1`}
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => {
                setDateTo(event.target.value);
                setOffset(0);
              }}
            />
          </label>
        </div>
        </section>
      ) : null}

      {error ? <p className={`${adminUi.alertError} mt-4`}>{error}</p> : null}
      {message ? <p className={`${adminUi.alertSuccess} mt-4`}>{message}</p> : null}
      {loading ? (
        <p className="mt-6 text-sm text-[var(--ml-steel)]">{t("loading")}</p>
      ) : total === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-[var(--ml-line)] p-6 text-center text-sm text-[var(--ml-steel)]">
          {t("maintenanceBillsEmpty")}
        </p>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]">
          <section aria-label={t("maintenanceBillsTitle")} className="min-w-0">
            <ul className={`${adminUi.list} divide-y divide-[var(--ml-line)]`}>
              {items.map((bill) => (
                <li key={bill.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(bill.id);
                      setMobileDetailOpen(true);
                    }}
                    aria-pressed={selectedId === bill.id}
                    className={`w-full rounded-lg px-3 py-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ml-brick)] ${selectedId === bill.id ? "bg-[var(--ml-paper)]" : "hover:bg-[var(--ml-paper)]"}`}
                  >
                    <span className="flex flex-wrap items-start justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-[var(--ml-ink)]">
                          {bill.worker_name || bill.worker_email || "—"}
                        </span>
                        <span className="mt-1 block text-sm text-[var(--ml-steel)]">
                          {bill.building_name} · {bill.location}
                        </span>
                        <span className="mt-1 block truncate text-xs text-[var(--ml-steel)]">
                          #{bill.ticket_id} · {bill.ticket_title}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-bold text-[var(--ml-ink)]">
                          {formatMoney(bill.amount, bill.currency, locale)}
                        </span>
                        <span className="mt-1 block text-xs text-[var(--ml-steel)]">
                          {formatDate(bill.receipt_date || bill.uploaded_at, locale)}
                        </span>
                      </span>
                    </span>
                    <span className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                      {bill.is_contest_test ? <PracticeDataBadge t={t} /> : null}
                      <span className={bill.reviewed_at ? "rounded-full bg-emerald-50 px-2 py-1 text-emerald-800" : "rounded-full bg-amber-50 px-2 py-1 text-amber-900"}>
                        {bill.reviewed_at ? t("maintenanceBillsReviewed") : t("maintenanceBillsNeedsReview")}
                      </span>
                      <span className={bill.sheet_synced_at ? "text-[var(--ml-steel)]" : "font-semibold text-amber-800"}>
                        {bill.sheet_synced_at ? t("maintenanceBillsSheetSynced") : t("maintenanceBillsSheetPending")}
                      </span>
                    </span>
                    <span className="mt-3 block text-sm font-semibold text-[var(--ml-brick)] lg:hidden">
                      {t("maintenanceBillsOpenDetails")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                className={adminUi.btnSecondary}
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
              >
                {t("maintenanceBillsPrevious")}
              </button>
              <span className="text-sm text-[var(--ml-steel)]">
                {formatTemplate(t("maintenanceBillsPage"), { current: currentPage, total: pageCount })}
              </span>
              <button
                type="button"
                className={adminUi.btnSecondary}
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset(offset + PAGE_SIZE)}
              >
                {t("maintenanceBillsNext")}
              </button>
            </div>
          </section>

          {selected ? (
            <div
              className={
                mobileDetailOpen
                  ? "fixed inset-0 z-50 flex items-end bg-black/40 p-0 lg:static lg:z-auto lg:block lg:bg-transparent lg:p-0"
                  : "hidden lg:block"
              }
            >
              <button
                type="button"
                className="absolute inset-0 lg:hidden"
                aria-label={t("maintenanceBillsCloseDetails")}
                onClick={() => setMobileDetailOpen(false)}
              />
              <section
                role={mobileDetailOpen && isNarrowScreen ? "dialog" : undefined}
                aria-modal={mobileDetailOpen && isNarrowScreen ? "true" : undefined}
                aria-labelledby="maintenance-bill-details-title"
                className="relative max-h-[90dvh] w-full space-y-4 overflow-y-auto rounded-t-2xl bg-[var(--ml-paper)] p-4 shadow-2xl lg:max-h-none lg:w-auto lg:overflow-visible lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none"
                aria-label={t("maintenanceBillsReceipt")}
              >
                <header className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <h2 id="maintenance-bill-details-title" className="font-semibold text-[var(--ml-ink)]">
                      {t("maintenanceBillsDetailsTitle")}
                    </h2>
                    {selected.is_contest_test ? <PracticeDataBadge t={t} /> : null}
                  </div>
                  <button
                    type="button"
                    ref={closeDetailsButtonRef}
                    className={`${adminUi.btnSecondary} lg:hidden`}
                    onClick={() => setMobileDetailOpen(false)}
                  >
                    {t("maintenanceBillsCloseDetails")}
                  </button>
                </header>
                <div className="rounded-xl border border-[var(--ml-line)] bg-white p-4">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">{t("maintenanceBillsWorkerLabel")}</dt>
                    <dd className="mt-1 break-words font-medium text-[var(--ml-ink)]">
                      {selected.worker_name || selected.worker_email || "—"}
                      {selected.worker_email && selected.worker_name ? (
                        <span className="block text-xs font-normal text-[var(--ml-steel)]">
                          {selected.worker_email}
                        </span>
                      ) : null}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">{t("maintenanceBillsWorkerConfirmed")}</dt>
                    <dd className="mt-1 font-bold text-[var(--ml-ink)]">{formatMoney(selected.amount, selected.currency, locale)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">{t("maintenanceBillsVendor")}</dt>
                    <dd className="mt-1 text-[var(--ml-ink)]">{selected.vendor || "—"}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">{t("maintenanceBillsBuildingLabel")}</dt>
                    <dd className="mt-1 text-[var(--ml-ink)]">{selected.building_name} · {selected.location}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">{t("maintenanceBillsTicket")}</dt>
                    <dd className="mt-1">
                      <Link className={adminUi.link} href={`/admin/maintenance/${selected.ticket_id}`}>
                        #{selected.ticket_id} · {selected.ticket_title}
                      </Link>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">{t("maintenanceBillsReceiptDate")}</dt>
                    <dd className="mt-1 text-[var(--ml-ink)]">{formatDate(selected.receipt_date, locale)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--ml-steel)]">{t("maintenanceBillsUploadedAt")}</dt>
                    <dd className="mt-1 text-[var(--ml-ink)]">{formatDate(selected.uploaded_at, locale)}</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  className={`${selected.reviewed_at ? adminUi.btnSecondary : adminUi.btnPrimary} mt-4 w-full sm:w-auto`}
                  disabled={busyId !== null}
                  onClick={() => void onReview(selected)}
                >
                  {busyId === selected.id
                  ? t("maintenanceBillsSaving")
                    : selected.reviewed_at
                      ? t("maintenanceBillsUndoReview")
                      : t("maintenanceBillsReview")}
                </button>
                <p className="mt-2 text-xs text-[var(--ml-steel)]">{t("maintenanceBillsPaymentStatusNote")}</p>
                </div>
                <BillReceiptPreview bill={selected} locale={locale} t={t} />
              </section>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
