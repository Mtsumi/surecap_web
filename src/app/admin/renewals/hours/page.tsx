"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAdminLocaleContext } from "../../AdminLocaleContext";
import { adminMe, type AdminUser } from "@/lib/adminApi";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError, isAdminNetworkError } from "@/lib/adminFetchError";
import {
  canAccessRenewalVisits,
  canEditJanitorAvailability,
  canPickJanitorAvailability,
} from "@/lib/maintenanceAdmin";
import {
  addAvailabilityOverride,
  deleteAvailabilityOverride,
  getAvailabilityHours,
  getAvailabilitySlots,
  listAvailabilityJanitors,
  listAvailabilityOverrides,
  putAvailabilityHours,
  type AvailabilityJanitor,
  type AvailabilitySlot,
  type DateOverride,
} from "@/lib/renewalBookingApi";
import {
  VISIT_SLOT_MINUTES,
  formatPreviewDay,
  formatTorontoTime,
  groupSlotsByTorontoDay,
  nextTorontoDays,
  weekdayLabel,
  weeklyHoursSaveError,
} from "@/lib/renewalVisitHelpers";
import { VisitAdminTabs } from "../VisitAdminTabs";

type WindowDraft = { start_time: string; end_time: string };

const EMPTY_WINDOWS: WindowDraft[][] = [[], [], [], [], [], [], []];

function windowsFromApi(
  windows: { weekday: number; start_time: string; end_time: string }[]
): WindowDraft[][] {
  const next = EMPTY_WINDOWS.map((day) => [...day]);
  for (const window of windows) {
    if (window.weekday < 0 || window.weekday > 6) continue;
    next[window.weekday].push({
      start_time: window.start_time,
      end_time: window.end_time,
    });
  }
  return next;
}

function saveFailureText(
  error: unknown,
  locale: "fr" | "en",
  fallback: string
): string {
  if (error instanceof Error && error.message.trim() && !isAdminNetworkError(error)) {
    const raw = error.message.trim();
    if (raw !== "Session expired") return raw.replace(/\u2014/g, "-").replace(/—/g, "-");
  }
  return formatAdminFetchError(error, locale, fallback);
}

export default function RenewalAvailabilityPage() {
  const { locale } = useAdminLocaleContext();
  const [me, setMe] = useState<AdminUser | null>(null);
  const [janitors, setJanitors] = useState<AvailabilityJanitor[]>([]);
  const [janitorId, setJanitorId] = useState<number | null>(null);
  const [slotMinutes, setSlotMinutes] = useState(15);
  const [windows, setWindows] = useState<WindowDraft[][]>(EMPTY_WINDOWS);
  const [overrides, setOverrides] = useState<DateOverride[]>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [overrideDate, setOverrideDate] = useState("");
  const [overrideMode, setOverrideMode] = useState<"block" | "custom">("block");
  const [customStart, setCustomStart] = useState("09:00");
  const [customEnd, setCustomEnd] = useState("12:00");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hoursError, setHoursError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const canPick = canPickJanitorAvailability(me);
  const canEdit = canEditJanitorAvailability(me);
  const queryJanitorId = canPick ? janitorId : null;

  const loadHours = useCallback(async (targetId: number | null, superAdmin: boolean) => {
    const janitorQuery = superAdmin ? targetId : null;
    const [hours, overrideRows, preview] = await Promise.all([
      getAvailabilityHours(janitorQuery),
      listAvailabilityOverrides(janitorQuery),
      getAvailabilitySlots(janitorQuery),
    ]);
    setSlotMinutes(hours.slot_minutes || 15);
    setWindows(windowsFromApi(hours.windows));
    setOverrides(overrideRows);
    setSlots(preview.slots);
    if (superAdmin && targetId == null) setJanitorId(hours.janitor_id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const user = await adminMe();
        if (cancelled) return;
        setMe(user);
        if (!canAccessRenewalVisits(user)) {
          setError("You do not have access to visit hours.");
          return;
        }
        if (canPickJanitorAvailability(user)) {
          const options = await listAvailabilityJanitors();
          if (cancelled) return;
          setJanitors(options);
          const first = options[0]?.id ?? null;
          setJanitorId(first);
          if (first != null) await loadHours(first, true);
        } else {
          await loadHours(null, false);
        }
      } catch (e) {
        if (!cancelled) {
          setError(formatAdminFetchError(e, "en", "Unable to load visit hours"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadHours]);

  const days = useMemo(() => nextTorontoDays(14), []);
  const grouped = useMemo(() => groupSlotsByTorontoDay(slots), [slots]);
  const hoursValidationError = useMemo(
    () => weeklyHoursSaveError(windows, locale),
    [windows, locale]
  );

  const changeJanitor = async (nextId: number) => {
    setJanitorId(nextId);
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      await loadHours(nextId, true);
    } catch (e) {
      setError(formatAdminFetchError(e, "en", "Unable to load visit hours"));
    } finally {
      setLoading(false);
    }
  };

  const updateWindow = (
    weekday: number,
    index: number,
    patch: Partial<WindowDraft>
  ) => {
    setWindows((current) =>
      current.map((day, dayIndex) =>
        dayIndex === weekday
          ? day.map((window, windowIndex) =>
              windowIndex === index ? { ...window, ...patch } : window
            )
          : day
      )
    );
    setSaved(false);
    setHoursError(null);
  };

  const saveHours = async () => {
    const validationError = weeklyHoursSaveError(windows, locale);
    if (validationError) {
      setHoursError(validationError);
      setSaved(false);
      return;
    }
    setSaving(true);
    setError(null);
    setHoursError(null);
    try {
      const payloadWindows = windows.flatMap((day, weekday) =>
        day.map((window) => ({
          weekday,
          start_time: window.start_time.slice(0, 5),
          end_time: window.end_time.slice(0, 5),
        }))
      );
      const savedHours = await putAvailabilityHours({
        ...(canPick && janitorId != null ? { janitor_id: janitorId } : {}),
        slot_minutes: slotMinutes,
        windows: payloadWindows,
      });
      setSlotMinutes(savedHours.slot_minutes);
      setWindows(windowsFromApi(savedHours.windows));
      const preview = await getAvailabilitySlots(queryJanitorId);
      setSlots(preview.slots);
      setSaved(true);
    } catch (e) {
      setHoursError(
        saveFailureText(
          e,
          locale,
          locale === "fr"
            ? "Impossible d’enregistrer les heures habituelles."
            : "Unable to save weekly hours"
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const addOverride = async () => {
    if (!overrideDate) {
      setError("Pick a date first");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await addAvailabilityOverride({
        ...(canPick && janitorId != null ? { janitor_id: janitorId } : {}),
        date: overrideDate,
        ...(overrideMode === "custom"
          ? { start_time: customStart.slice(0, 5), end_time: customEnd.slice(0, 5) }
          : {}),
      });
      const [overrideRows, preview] = await Promise.all([
        listAvailabilityOverrides(queryJanitorId),
        getAvailabilitySlots(queryJanitorId),
      ]);
      setOverrides(overrideRows);
      setSlots(preview.slots);
    } catch (e) {
      setError(formatAdminFetchError(e, "en", "Unable to save the date override"));
    } finally {
      setSaving(false);
    }
  };

  const removeOverride = async (id: number) => {
    setSaving(true);
    setError(null);
    try {
      await deleteAvailabilityOverride(id, queryJanitorId);
      setOverrides((current) => current.filter((row) => row.id !== id));
      const preview = await getAvailabilitySlots(queryJanitorId);
      setSlots(preview.slots);
    } catch (e) {
      setError(formatAdminFetchError(e, "en", "Unable to delete the override"));
    } finally {
      setSaving(false);
    }
  };

  if (me && !canAccessRenewalVisits(me)) {
    return (
      <div>
        <h1 className={adminUi.pageTitle}>
          {locale === "fr" ? "Planification" : "Scheduling"}
        </h1>
        <p className={`${adminUi.alertError} mt-4`}>You do not have access to visit hours.</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className={adminUi.pageTitle}>
        {locale === "fr" ? "Planification" : "Scheduling"}
      </h1>
      <p className={adminUi.pageSubtitle}>
        {locale === "fr"
          ? "Heures habituelles de la semaine. Le calendrier sert à changer un jour."
          : "Usual weekly hours. Use the calendar to change one day."}
      </p>
      <div className="mt-5">
        <VisitAdminTabs />
      </div>

      {error ? <p className={`${adminUi.alertError} mb-4`}>{error}</p> : null}
      {saved ? <p className={`${adminUi.alertSuccess} mb-4`}>Weekly hours saved.</p> : null}

      {canPick ? (
        <label className="mb-6 block max-w-md">
          <span className={adminUi.fieldLabel}>Janitor</span>
          <select
            className={adminUi.input}
            value={janitorId ?? ""}
            onChange={(e) => void changeJanitor(Number(e.target.value))}
            disabled={loading || janitors.length === 0}
          >
            {janitors.length === 0 ? (
              <option value="">No janitors have visits turned on</option>
            ) : (
              janitors.map((janitor) => (
                <option key={janitor.id} value={janitor.id}>
                  {janitor.display_name || janitor.email}
                </option>
              ))
            )}
          </select>
        </label>
      ) : null}
      {canPick && !canEdit ? (
        <p className={`${adminUi.pageSubtitle} mb-4`}>View only.</p>
      ) : null}

      {loading ? <p className={adminUi.empty}>Loading hours…</p> : null}

      {!loading && (!canPick || janitorId != null) ? (
        <div className="space-y-6">
          <section className={adminUi.cardPad}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className={adminUi.sectionTitle}>
                  {locale === "fr"
                    ? "Vos heures habituelles, répétées chaque semaine"
                    : "Your usual hours, repeats every week"}
                </h2>
                <p className="mt-1 text-sm text-[var(--ml-steel)]">
                  {locale === "fr"
                    ? "Les locataires peuvent réserver dans les 14 prochains jours. Pour changer un jour, utilisez le calendrier."
                    : "Tenants can book in the next 14 days. To change one day, use the calendar."}
                </p>
              </div>
              <label className="block">
                <span className={adminUi.fieldLabel}>Slot length</span>
                <select
                  className={adminUi.input}
                  value={slotMinutes}
                  disabled={!canEdit}
                  onChange={(e) => {
                    setSlotMinutes(Number(e.target.value));
                    setSaved(false);
                  }}
                >
                  {VISIT_SLOT_MINUTES.map((value) => (
                    <option key={value} value={value}>
                      {value} min
                    </option>
                  ))}
                  {VISIT_SLOT_MINUTES.includes(
                    slotMinutes as (typeof VISIT_SLOT_MINUTES)[number]
                  ) ? null : (
                    <option value={slotMinutes}>{slotMinutes} min</option>
                  )}
                </select>
              </label>
            </div>

            <div className="mt-4 space-y-3">
              {Array.from({ length: 7 }, (_, weekday) => (
                <div
                  key={weekday}
                  className="rounded-lg border border-[var(--ml-line)] px-3 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{weekdayLabel(weekday, locale)}</p>
                    {canEdit ? (
                    <button
                      type="button"
                      className={adminUi.btnGhost}
                      onClick={() => {
                        setWindows((current) =>
                          current.map((day, index) =>
                            index === weekday
                              ? [...day, { start_time: "09:00", end_time: "12:00" }]
                              : day
                          )
                        );
                        setSaved(false);
                        setHoursError(null);
                      }}
                    >
                      Add window
                    </button>
                    ) : null}
                  </div>
                  {windows[weekday].length === 0 ? (
                    <p className="mt-2 text-sm text-[var(--ml-steel)]">Unavailable</p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {windows[weekday].map((window, index) => (
                        <div key={`${weekday}-${index}`} className="flex flex-wrap items-center gap-2">
                          <input
                            type="time"
                            className={adminUi.input + " !mt-0 w-auto"}
                            value={window.start_time}
                            disabled={!canEdit}
                            onChange={(e) =>
                              updateWindow(weekday, index, { start_time: e.target.value })
                            }
                          />
                          <span className="text-sm text-[var(--ml-steel)]">to</span>
                          <input
                            type="time"
                            className={adminUi.input + " !mt-0 w-auto"}
                            value={window.end_time}
                            disabled={!canEdit}
                            onChange={(e) =>
                              updateWindow(weekday, index, { end_time: e.target.value })
                            }
                          />
                          {canEdit ? (
                          <button
                            type="button"
                            className={adminUi.btnGhost}
                            onClick={() => {
                              setWindows((current) =>
                                current.map((day, dayIndex) =>
                                  dayIndex === weekday
                                    ? day.filter((_, windowIndex) => windowIndex !== index)
                                    : day
                                )
                              );
                              setSaved(false);
                              setHoursError(null);
                            }}
                          >
                            Remove
                          </button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {hoursError || hoursValidationError ? (
              <p className={`${adminUi.alertError} mt-4`}>
                {hoursError || hoursValidationError}
              </p>
            ) : null}

            {canEdit ? (
              <button
                type="button"
                className={`${adminUi.btnPrimary} mt-4`}
                disabled={saving || Boolean(hoursValidationError)}
                onClick={() => void saveHours()}
              >
                {saving ? "Saving…" : "Save"}
              </button>
            ) : null}
          </section>

          <section className={adminUi.cardPad}>
            <h2 className={adminUi.sectionTitle}>Date overrides</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className={adminUi.fieldLabel}>Date</span>
                <input
                  type="date"
                  className={adminUi.input}
                  value={overrideDate}
                  onChange={(e) => setOverrideDate(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={adminUi.fieldLabel}>Override</span>
                <select
                  className={adminUi.input}
                  value={overrideMode}
                  onChange={(e) =>
                    setOverrideMode(e.target.value === "custom" ? "custom" : "block")
                  }
                >
                  <option value="block">Block whole day</option>
                  <option value="custom">Custom hours</option>
                </select>
              </label>
              {overrideMode === "custom" ? (
                <>
                  <label className="block">
                    <span className={adminUi.fieldLabel}>Start</span>
                    <input
                      type="time"
                      className={adminUi.input}
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className={adminUi.fieldLabel}>End</span>
                    <input
                      type="time"
                      className={adminUi.input}
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                    />
                  </label>
                </>
              ) : null}
            </div>
            {canEdit ? (
              <button
                type="button"
                className={`${adminUi.btnSecondary} mt-4`}
                disabled={saving}
                onClick={() => void addOverride()}
              >
                Add override
              </button>
            ) : null}

            {overrides.length === 0 ? (
              <p className={`${adminUi.empty} mt-4`}>No date overrides.</p>
            ) : (
              <ul className={`${adminUi.list} mt-4`}>
                {overrides.map((row) => (
                  <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {row.date}
                      {row.blocked
                        ? " · Blocked"
                        : ` · ${row.start_time}–${row.end_time}`}
                    </span>
                    {canEdit ? (
                      <button
                        type="button"
                        className={adminUi.btnGhost}
                        disabled={saving}
                        onClick={() => void removeOverride(row.id)}
                      >
                        Delete
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={adminUi.cardPad}>
            <h2 className={adminUi.sectionTitle}>Next 14 days</h2>
            <div className="mt-4 space-y-4">
              {days.map((day) => {
                const daySlots = grouped.get(day) ?? [];
                return (
                  <div key={day}>
                    <p className="text-sm font-semibold">{formatPreviewDay(day, locale)}</p>
                    {daySlots.length === 0 ? (
                      <p className="mt-1 text-sm text-[var(--ml-steel)]">No slots</p>
                    ) : (
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {daySlots.map((slot) => (
                          <li
                            key={slot.starts_at}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                              slot.available
                                ? "border-[var(--ml-line)] bg-[var(--ml-paper)]"
                                : "border-[#c8e6d4] bg-[#e4f3eb] text-[var(--ml-pine)]"
                            }`}
                          >
                            {formatTorontoTime(slot.starts_at, locale)}
                            {slot.available
                              ? " · Free"
                              : ` · ${slot.tenant_name || "Booked"}${
                                  slot.unit_number ? ` · ${slot.unit_number}` : ""
                                }`}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
