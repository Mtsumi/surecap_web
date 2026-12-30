"use client";

import { useEffect, useMemo, useState } from "react";
import PublicInfoShell from "@/components/PublicInfoShell";
import {
  ApiError,
  bookRenewalVisit,
  cancelRenewalVisit,
  fetchRenewalVisitBooking,
  rescheduleRenewalVisit,
  sendRenewalVisitCantMakeIt,
  type RenewalVisitPublic,
} from "@/lib/api";
import { formatClientFetchError } from "@/lib/clientFetchError";
import type { Locale } from "@/lib/i18n";
import { syncDocumentLang } from "@/lib/localePreference";
import {
  formatDayChip,
  formatTorontoDateTime,
  formatTorontoTime,
  groupSlotsByTorontoDay,
  nextTorontoDays,
} from "@/lib/renewalVisitHelpers";
import { visitText } from "@/lib/renewalVisitText";

const dayButton =
  "flex min-h-[4.25rem] min-w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-xl border px-2 py-2 text-center";
const timeButton =
  "min-h-12 rounded-xl border border-[#d6d0c4] bg-white px-3 py-2 text-sm font-semibold text-[#292524] hover:border-[#3d5a45]";
const primaryButton =
  "min-h-12 w-full rounded-lg bg-[#3d5a45] px-4 py-3 text-base font-semibold text-white transition hover:bg-[#324a39] disabled:opacity-60";
const secondaryButton =
  "min-h-12 w-full rounded-lg border border-[#d6d0c4] bg-white px-4 py-3 text-base font-semibold text-[#292524] disabled:opacity-60";

function localeFromLanguage(language: string | null | undefined): Locale {
  return language === "en" ? "en" : "fr";
}

export default function RenewalVisitBookingPage({ token }: { token: string }) {
  const [locale, setLocale] = useState<Locale>("fr");
  const [data, setData] = useState<RenewalVisitPublic | null>(null);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [pendingSlot, setPendingSlot] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cantOpen, setCantOpen] = useState(false);
  const [cantMessage, setCantMessage] = useState("");
  const [thanks, setThanks] = useState(false);
  const [justBooked, setJustBooked] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const applyLocale = (next: Locale) => {
    setLocale(next);
    syncDocumentLang(next);
  };

  const load = async (opts?: { keepLocale?: boolean }) => {
    const next = await fetchRenewalVisitBooking(token);
    setData(next);
    if (!opts?.keepLocale) applyLocale(localeFromLanguage(next.language));
    return next;
  };

  useEffect(() => {
    let cancelled = false;
    fetchRenewalVisitBooking(token)
      .then((next) => {
        if (cancelled) return;
        setData(next);
        applyLocale(localeFromLanguage(next.language));
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && (e.status === 404 || e.status === 410)) {
          setExpired(true);
        } else {
          setError(e);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const days = useMemo(() => nextTorontoDays(14), []);
  const grouped = useMemo(
    () => groupSlotsByTorontoDay(data?.slots ?? []),
    [data?.slots]
  );

  useEffect(() => {
    if (!data) return;
    const firstOpen = days.find((day) => (grouped.get(day) ?? []).length > 0);
    setSelectedDay((current) => {
      if (current && (grouped.get(current) ?? []).length > 0) return current;
      return firstOpen ?? days[0] ?? null;
    });
  }, [data, days, grouped]);

  const janitor = data?.janitor_first_name || (locale === "fr" ? "votre concierge" : "your janitor");
  const building = data?.building_name || data?.building_address || "";
  const title = data
    ? visitText(locale, "bookTitle", { name: janitor })
    : visitText(locale, expired ? "expiredTitle" : "loading");
  const intro = data
    ? visitText(locale, "unitLine", {
        building: building || "Montreal Living",
        unit: data.unit_number,
      })
    : "";

  const errorText =
    error == null
      ? null
      : error === "slotTaken"
        ? visitText(locale, "slotTaken")
        : error === "messageRequired"
          ? visitText(locale, "messageRequired")
          : formatClientFetchError(error, locale, visitText(locale, "error"));
  const showPicker = Boolean(data && (!data.booking || changing));
  const daySlots = selectedDay ? grouped.get(selectedDay) ?? [] : [];

  const reloadAfterConflict = async () => {
    setError("slotTaken");
    setPendingSlot(null);
    try {
      await load({ keepLocale: true });
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 410)) {
        setExpired(true);
        setData(null);
      }
    }
  };

  const confirmSlot = async () => {
    if (!pendingSlot || !data) return;
    setBusy(true);
    setError(null);
    try {
      if (data.booking && changing) {
        await rescheduleRenewalVisit(token, pendingSlot);
      } else {
        await bookRenewalVisit(token, pendingSlot);
      }
      const next = await load({ keepLocale: true });
      setJustBooked(next.booking?.starts_at ?? pendingSlot);
      setChanging(false);
      setPendingSlot(null);
      setNotice(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        await reloadAfterConflict();
      } else if (e instanceof ApiError && (e.status === 404 || e.status === 410)) {
        setExpired(true);
        setData(null);
      } else {
        setError(e);
      }
    } finally {
      setBusy(false);
    }
  };

  const cancelVisit = async () => {
    setBusy(true);
    setError(null);
    try {
      await cancelRenewalVisit(token);
      await load({ keepLocale: true });
      setConfirmCancel(false);
      setChanging(false);
      setJustBooked(null);
      setNotice(visitText(locale, "cancelled"));
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 410)) {
        setExpired(true);
        setData(null);
      } else {
        setError(e);
      }
    } finally {
      setBusy(false);
    }
  };

  const sendCantMakeIt = async () => {
    const message = cantMessage.trim();
    if (!message) {
      setError("messageRequired");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendRenewalVisitCantMakeIt(token, message);
      setThanks(true);
      setCantOpen(false);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 410)) {
        setExpired(true);
        setData(null);
      } else {
        setError(e);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicInfoShell
      locale={locale}
      onLocaleChange={applyLocale}
      title={title}
      intro={intro}
      relatedHref="/support"
      relatedLabel={visitText(locale, "help")}
    >
      {expired ? (
        <p className="text-sm text-[#57534e]">{visitText(locale, "expiredBody")}</p>
      ) : null}

      {!data && !expired ? (
        errorText ? (
          <p role="alert" className="text-sm text-[#7f1d1d]">
            {errorText}
          </p>
        ) : (
          <p>{visitText(locale, "loading")}</p>
        )
      ) : null}

      {data && thanks ? (
        <p className="text-[#292524]">{visitText(locale, "thanks", { name: janitor })}</p>
      ) : null}

      {data && !thanks ? (
        <div className="space-y-6">
          {errorText ? (
            <p role="alert" className="text-sm text-[#7f1d1d]">
              {errorText}
            </p>
          ) : null}
          {notice ? <p className="text-sm text-[#3d5a45]">{notice}</p> : null}

          {data.booking && !changing ? (
            <section className="space-y-4">
              <div className="rounded-xl border border-[#d6d0c4] bg-[#f4f1ec] px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78716c]">
                  {visitText(locale, "bookedTitle")}
                </p>
                <p className="mt-2 text-lg font-semibold text-[#292524]">
                  {formatTorontoDateTime(justBooked || data.booking.starts_at, locale)}
                </p>
                <p className="mt-1 text-sm text-[#57534e]">
                  {visitText(locale, "bookedBody", {
                    when:
                      formatTorontoDateTime(justBooked || data.booking.starts_at, locale) ??
                      "",
                  })}
                </p>
              </div>
              {confirmCancel ? (
                <div className="space-y-3">
                  <p className="text-sm font-medium">{visitText(locale, "cancelConfirm")}</p>
                  <button
                    type="button"
                    className={primaryButton}
                    disabled={busy}
                    onClick={() => void cancelVisit()}
                  >
                    {visitText(locale, "cancelYes")}
                  </button>
                  <button
                    type="button"
                    className={secondaryButton}
                    disabled={busy}
                    onClick={() => setConfirmCancel(false)}
                  >
                    {visitText(locale, "keepVisit")}
                  </button>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    className={primaryButton}
                    disabled={busy}
                    onClick={() => {
                      setChanging(true);
                      setJustBooked(null);
                      setNotice(null);
                    }}
                  >
                    {visitText(locale, "changeTime")}
                  </button>
                  <button
                    type="button"
                    className={secondaryButton}
                    disabled={busy}
                    onClick={() => setConfirmCancel(true)}
                  >
                    {visitText(locale, "cancel")}
                  </button>
                </div>
              )}
            </section>
          ) : null}

          {showPicker ? (
            pendingSlot ? (
              <section className="space-y-4">
                <h2 className="text-base font-semibold text-[#1c1917]">
                  {visitText(locale, "confirmTitle")}
                </h2>
                <p className="text-lg font-semibold text-[#292524]">
                  {formatTorontoDateTime(pendingSlot, locale)}
                </p>
                <button
                  type="button"
                  className={primaryButton}
                  disabled={busy}
                  onClick={() => void confirmSlot()}
                >
                  {visitText(locale, "confirm")}
                </button>
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={busy}
                  onClick={() => setPendingSlot(null)}
                >
                  {visitText(locale, "back")}
                </button>
              </section>
            ) : (
              <section className="space-y-5">
                {changing ? (
                  <button
                    type="button"
                    className="text-sm font-medium text-[#3d5a45] underline"
                    onClick={() => setChanging(false)}
                  >
                    {visitText(locale, "back")}
                  </button>
                ) : null}
                <div>
                  <h2 className="text-base font-semibold text-[#1c1917]">
                    {visitText(locale, "pickDay")}
                  </h2>
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {days.map((day) => {
                      const open = (grouped.get(day) ?? []).length > 0;
                      const chip = formatDayChip(day, locale);
                      const active = selectedDay === day;
                      return (
                        <button
                          key={day}
                          type="button"
                          disabled={!open}
                          onClick={() => setSelectedDay(day)}
                          className={`${dayButton} ${
                            !open
                              ? "cursor-not-allowed border-[#e7e0d5] bg-[#f4f1ec] text-[#a8a29e]"
                              : active
                                ? "border-[#3d5a45] bg-[#3d5a45] text-white"
                                : "border-[#d6d0c4] bg-white text-[#292524]"
                          }`}
                        >
                          <span className="text-[11px] font-semibold uppercase tracking-wide">
                            {chip.weekday}
                          </span>
                          <span className="mt-1 text-sm font-semibold">{chip.day}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#1c1917]">
                    {visitText(locale, "pickTime")}
                  </h2>
                  {data.slots.length === 0 ? (
                    <p className="mt-2 text-sm text-[#57534e]">{visitText(locale, "noSlots")}</p>
                  ) : daySlots.length === 0 ? (
                    <p className="mt-2 text-sm text-[#57534e]">
                      {visitText(locale, "noSlotsDay")}
                    </p>
                  ) : (
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {daySlots.map((slot) => (
                        <button
                          key={slot.starts_at}
                          type="button"
                          className={timeButton}
                          onClick={() => {
                            setPendingSlot(slot.starts_at);
                            setError(null);
                          }}
                        >
                          {formatTorontoTime(slot.starts_at, locale)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )
          ) : null}

          {cantOpen ? (
            <section className="space-y-3">
              <p className="text-sm text-[#57534e]">
                {visitText(locale, "cantMakeItHint", { name: janitor })}
              </p>
              <textarea
                className="min-h-28 w-full rounded-lg border border-[#d6d0c4] bg-white px-3 py-2 text-base text-[#292524]"
                value={cantMessage}
                onChange={(e) => setCantMessage(e.target.value)}
                disabled={busy}
              />
              <button
                type="button"
                className={primaryButton}
                disabled={busy}
                onClick={() => void sendCantMakeIt()}
              >
                {visitText(locale, "send")}
              </button>
            </section>
          ) : (
            <button
              type="button"
              className="text-sm font-medium text-[#3d5a45] underline"
              onClick={() => {
                setCantOpen(true);
                setError(null);
              }}
            >
              {visitText(locale, "cantMakeIt")}
            </button>
          )}
        </div>
      ) : null}
    </PublicInfoShell>
  );
}
