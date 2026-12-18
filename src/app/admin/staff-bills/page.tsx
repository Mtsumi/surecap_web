"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  adminMe,
  getAdminStaffBill,
  linkAdminStaffBillSheet,
  listAdminStaffBills,
} from "@/lib/adminApi";
import type {
  AdminStaffBillDetail,
  AdminStaffBillPerson,
  AdminStaffBillsList,
} from "@/lib/adminApi";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { useAdminLocaleContext } from "../AdminLocaleContext";
import type { AdminMessageKey } from "@/lib/adminI18n";

type RoleFilter = "all" | "worker" | "janitor";

function formatMoney(value: number, locale: "en" | "fr"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CAD",
  }).format(value);
}

function formatMonth(value: string, locale: "en" | "fr"): string {
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return value;
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
}

function formatDate(value: string | null, locale: "en" | "fr"): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}

function personName(person: AdminStaffBillPerson): string {
  return person.display_name?.trim() || person.email;
}

function isJanitor(person: AdminStaffBillPerson): boolean {
  return person.maintenance_role === "janitor" ||
    person.maintenance_role === "property_administrator";
}

function DetailPanel({
  detail,
  loading,
  locale,
  t,
  onLinked,
}: {
  detail: AdminStaffBillDetail | null;
  loading: boolean;
  locale: "en" | "fr";
  t: (key: AdminMessageKey) => string;
  onLinked: () => Promise<void>;
}) {
  const [sheetInput, setSheetInput] = useState("");
  const [linking, setLinking] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  if (loading) {
    return <div className={adminUi.cardPad}>{t("loading")}</div>;
  }
  if (!detail) {
    return (
      <div className={`${adminUi.cardPad} text-sm text-[var(--ml-steel)]`}>
        {t("staffBillsSelectPerson")}
      </div>
    );
  }

  const billsByBuilding = new Map<string, number[]>();
  for (const line of detail.bills) {
    const amounts = billsByBuilding.get(line.building_key) ?? [];
    amounts.push(line.amount);
    billsByBuilding.set(line.building_key, amounts);
  }

  const submitSheetLink = async (event: FormEvent) => {
    event.preventDefault();
    if (linking || !sheetInput.trim()) return;
    setLinking(true);
    setLinkError(null);
    try {
      await linkAdminStaffBillSheet(detail.user_id, sheetInput.trim());
      setSheetInput("");
      await onLinked();
    } catch (cause) {
      setLinkError(
        formatAdminFetchError(cause, locale, t("staffBillsLoadingError"))
      );
    } finally {
      setLinking(false);
    }
  };

  return (
    <section className="space-y-4" aria-label={personName(detail)}>
      <div className={adminUi.cardPad}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className={adminUi.sectionTitle}>{personName(detail)}</h2>
            <p className="mt-1 break-all text-sm text-[var(--ml-steel)]">{detail.email}</p>
          </div>
          {detail.sheet_url ? (
            <a
              className={adminUi.btnSecondary}
              href={detail.sheet_url}
              target="_blank"
              rel="noreferrer"
            >
              {t("staffBillsOpenSheet")}
            </a>
          ) : (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-900">
              {t("staffBillsNotLinked")}
            </span>
          )}
        </div>

        {!detail.sheet_url ? (
          <form
            onSubmit={(event) => void submitSheetLink(event)}
            className="mt-4 rounded-xl bg-[var(--ml-paper)] p-4"
          >
            <p className="text-sm text-[var(--ml-steel)]">{t("staffBillsLinkSheetHelp")}</p>
            <label className="mt-3 block text-sm text-[var(--ml-steel)]">
              {t("staffBillsSheetLink")}
              <input
                className={`${adminUi.input} mt-1`}
                type="url"
                value={sheetInput}
                onChange={(event) => setSheetInput(event.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                disabled={linking}
                required
              />
            </label>
            {linkError ? <p className={`${adminUi.alertError} mt-3`}>{linkError}</p> : null}
            <button
              className={`${adminUi.btnPrimary} mt-3`}
              type="submit"
              disabled={linking || !sheetInput.trim()}
            >
              {linking ? t("loading") : t("staffBillsLinkSheetAction")}
            </button>
          </form>
        ) : null}

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-[var(--ml-paper)] p-4">
            <p className="text-sm text-[var(--ml-steel)]">{t("staffBillsBillsTotal")}</p>
            <p className="mt-1 text-xl font-semibold text-[var(--ml-ink)]">
              {formatMoney(detail.totals.bills, locale)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--ml-paper)] p-4">
            <p className="text-sm text-[var(--ml-steel)]">{t("staffBillsPaymentsTotal")}</p>
            <p className="mt-1 text-xl font-semibold text-[var(--ml-ink)]">
              {formatMoney(detail.totals.transfers, locale)}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-[var(--ml-steel)]">
          {t("staffBillsSync")}: {detail.sync_result === "ok"
            ? `${t("staffBillsSynced")} · ${formatDate(detail.last_synced_at, locale)}`
            : detail.sync_result === "error"
              ? t("staffBillsSyncFailed")
              : detail.sheet_url
                ? t("staffBillsWaitingSync")
                : t("staffBillsNotLinked")}
        </p>
        {detail.sync_error ? (
          <p className="mt-1 break-words text-xs text-red-700">{detail.sync_error}</p>
        ) : null}
        {detail.unassigned_tabs.length ? (
          <p className="mt-2 break-words rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {t("staffBillsUnassignedTabs").replace(
              "{tabs}",
              detail.unassigned_tabs.join(", ")
            )}
          </p>
        ) : null}
      </div>

      <div className={adminUi.cardPad}>
        <h3 className={adminUi.sectionTitle}>{t("staffBillsBillLines")}</h3>
        {billsByBuilding.size ? (
          <ul className="mt-3 divide-y divide-[var(--ml-line)]">
            {Array.from(billsByBuilding.entries())
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([building, amounts]) => (
                <li
                  key={building}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <span className="min-w-0 truncate text-[var(--ml-ink)]">{building}</span>
                  <span className="shrink-0 font-semibold text-[var(--ml-ink)]">
                    {formatMoney(
                      amounts.reduce(
                        (sum: number, amount: number) => sum + amount,
                        0
                      ),
                      locale
                    )}
                  </span>
                </li>
              ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-[var(--ml-steel)]">—</p>
        )}
      </div>

      <div className={adminUi.cardPad}>
        <h3 className={adminUi.sectionTitle}>{t("staffBillsTransfers")}</h3>
        {detail.transfers.length ? (
          <ul className="mt-3 divide-y divide-[var(--ml-line)]">
            {detail.transfers.map((transfer) => (
              <li
                key={transfer.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <span className="text-[var(--ml-steel)]">
                  {formatDate(transfer.transfer_date, locale)}
                </span>
                <span className="font-semibold text-[var(--ml-ink)]">
                  {formatMoney(transfer.amount, locale)}
                </span>
                {transfer.description ? (
                  <span className="w-full break-words text-xs text-[var(--ml-steel)]">
                    {transfer.description}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-[var(--ml-steel)]">—</p>
        )}
      </div>
    </section>
  );
}

export default function StaffBillsPage() {
  const { t, locale } = useAdminLocaleContext();
  const [isSuper, setIsSuper] = useState<boolean | null>(null);
  const [summary, setSummary] = useState<AdminStaffBillsList | null>(null);
  const [month, setMonth] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AdminStaffBillDetail | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminMe()
      .then((user) => {
        if (!cancelled) setIsSuper(user.is_super_admin);
      })
      .catch((cause) => {
        if (!cancelled) {
          setError(formatAdminFetchError(cause, locale, t("staffBillsLoadingError")));
          setIsSuper(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [locale, t]);

  const loadSummary = useCallback(async (selectedMonth?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await listAdminStaffBills(selectedMonth);
      setSummary(data);
      setMonth(data.month);
      setSelectedId((current) =>
        data.people.some((person) => person.user_id === current)
          ? current
          : data.people[0]?.user_id ?? null
      );
    } catch (cause) {
      setSummary(null);
      setError(formatAdminFetchError(cause, locale, t("staffBillsLoadingError")));
    } finally {
      setLoading(false);
    }
  }, [locale, t]);

  useEffect(() => {
    if (isSuper === true) void loadSummary();
  }, [isSuper, loadSummary]);

  useEffect(() => {
    if (isSuper !== true || !month || selectedId == null) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    getAdminStaffBill(selectedId, month)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((cause) => {
        if (!cancelled) {
          setDetail(null);
          setError(formatAdminFetchError(cause, locale, t("staffBillsLoadingError")));
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isSuper, locale, month, selectedId, t]);

  const people = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (summary?.people ?? []).filter((person) => {
      const matchesRole =
        roleFilter === "all" ||
        (roleFilter === "worker"
          ? person.maintenance_role === "worker"
          : isJanitor(person));
      const matchesSearch =
        !query ||
        `${person.display_name ?? ""} ${person.email}`.toLowerCase().includes(query);
      return matchesRole && matchesSearch;
    });
  }, [roleFilter, search, summary?.people]);

  useEffect(() => {
    if (!people.length) {
      setSelectedId(null);
      return;
    }
    if (!people.some((person) => person.user_id === selectedId)) {
      setSelectedId(people[0].user_id);
    }
  }, [people, selectedId]);

  if (isSuper === false) {
    return <p className={adminUi.alertError}>{error || t("staffBillsAccessDenied")}</p>;
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className={adminUi.pageTitle}>{t("staffBillsTitle")}</h1>
          <p className={adminUi.pageSubtitle}>{t("staffBillsSubtitle")}</p>
        </div>
        <label className="block min-w-52 text-sm text-[var(--ml-steel)]">
          {t("staffBillsMonth")}
          <select
            className={`${adminUi.input} mt-1`}
            value={month}
            onChange={(event) => {
              const value = event.target.value;
              setMonth(value);
              void loadSummary(value);
            }}
          >
            {Array.from(
              new Set([
                ...(summary?.available_months ?? []),
                ...(month ? [month] : []),
              ])
            )
              .sort((a, b) => b.localeCompare(a))
              .map((value) => (
                <option key={value} value={value}>
                  {formatMonth(value, locale)}
                </option>
              ))}
          </select>
        </label>
      </div>

      {error ? <p className={`${adminUi.alertError} mt-4`}>{error}</p> : null}

      <section className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_13rem_13rem]">
        <label className="block text-sm text-[var(--ml-steel)]">
          {t("staffBillsSearch")}
          <input
            className={`${adminUi.input} mt-1`}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("staffBillsSearch")}
          />
        </label>
        <label className="block text-sm text-[var(--ml-steel)]">
          {t("staffBillsRole")}
          <select
            className={`${adminUi.input} mt-1`}
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value as RoleFilter)}
          >
            <option value="all">{t("staffBillsAllRoles")}</option>
            <option value="worker">{t("staffBillsWorkerRole")}</option>
            <option value="janitor">{t("staffBillsJanitorRole")}</option>
          </select>
        </label>
        <button
          type="button"
          className={`${adminUi.btnSecondary} self-end`}
          onClick={() => void loadSummary(month || undefined)}
          disabled={loading}
        >
          {t("refresh")}
        </button>
      </section>

      {loading ? (
        <p className="mt-6 text-sm text-[var(--ml-steel)]">{t("loading")}</p>
      ) : people.length ? (
        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(16rem,0.85fr)_minmax(0,1.15fr)]">
          <section className="space-y-2" aria-label={t("staffBillsTitle")}>
            {people.map((person) => {
              const selected = selectedId === person.user_id;
              return (
                <button
                  key={person.user_id}
                  type="button"
                  onClick={() => setSelectedId(person.user_id)}
                  aria-pressed={selected}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${selected
                    ? "border-[var(--ml-ink)] bg-white shadow-sm"
                    : "border-[var(--ml-line)] bg-white hover:border-[var(--ml-steel)]"}`}
                >
                  <span className="flex flex-wrap items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-[var(--ml-ink)]">
                        {personName(person)}
                      </span>
                      <span className="mt-1 block truncate text-xs text-[var(--ml-steel)]">
                        {person.email}
                      </span>
                    </span>
                    <span className="rounded-full bg-[var(--ml-paper)] px-2 py-1 text-xs text-[var(--ml-steel)]">
                      {person.maintenance_role === "worker"
                        ? t("staffBillsWorkerRole")
                        : t("staffBillsJanitorRole")}
                    </span>
                  </span>
                  <span className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <span>
                      <span className="block text-[var(--ml-steel)]">{t("staffBillsBillsTotal")}</span>
                      <span className="mt-0.5 block font-semibold text-[var(--ml-ink)]">
                        {formatMoney(person.totals.bills, locale)}
                      </span>
                    </span>
                    <span>
                      <span className="block text-[var(--ml-steel)]">{t("staffBillsPaymentsTotal")}</span>
                      <span className="mt-0.5 block font-semibold text-[var(--ml-ink)]">
                        {formatMoney(person.totals.transfers, locale)}
                      </span>
                    </span>
                  </span>
                  <span className="mt-3 block text-xs text-[var(--ml-steel)]">
                    {person.sync_result === "ok"
                      ? `${t("staffBillsSynced")} · ${formatDate(person.last_synced_at, locale)}`
                      : person.sync_result === "error"
                        ? t("staffBillsSyncFailed")
                        : person.sheet_url
                          ? t("staffBillsWaitingSync")
                          : t("staffBillsNotLinked")}
                  </span>
                </button>
              );
            })}
          </section>
          <DetailPanel
            key={selectedId ?? "no-selection"}
            detail={detail}
            loading={detailLoading}
            locale={locale}
            t={t}
            onLinked={async () => {
              await loadSummary(month || undefined);
              if (selectedId != null && month) {
                setDetail(await getAdminStaffBill(selectedId, month));
              }
            }}
          />
        </div>
      ) : (
        <div className={`${adminUi.empty} mt-5`}>
          {summary?.people.length ? t("staffBillsNoSearchResults") : t("staffBillsEmpty")}
        </div>
      )}
    </div>
  );
}
