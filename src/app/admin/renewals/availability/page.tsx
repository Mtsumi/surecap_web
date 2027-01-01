"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAdminLocaleContext } from "../../AdminLocaleContext";
import { adminMe, listAdminUsers, type AdminUser } from "@/lib/adminApi";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError, isAdminNetworkError } from "@/lib/adminFetchError";
import { canAccessRenewalVisits } from "@/lib/maintenanceAdmin";
import {
  bulkAvailabilityOverrides,
  clearAvailabilityOverridesForDate,
  getAvailabilityPrompt,
  getRenewalSchedule,
  type ScheduleEvent,
} from "@/lib/renewalBookingApi";
import { listRenewalVisitSettings } from "@/lib/renewalPilotApi";
import { showsRenewalVisitsSwitch } from "@/lib/renewalPilotHelpers";
import {
  WEEKDAY_LABELS,
  WEEKDAY_LABELS_FR,
  formatPreviewDay,
  formatTorontoTime,
  weeklyHoursSaveError,
} from "@/lib/renewalVisitHelpers";
import {
  daysInclusive,
  formatMonthTitle,
  formatWeekTitle,
  groupScheduleEventsByDay,
  isSameMonth,
  monthGridDays,
  scheduleEventClass,
  scheduleEventHref,
  scheduleEventLabel,
  shiftMonth,
  shiftWeek,
  todayCursor,
  visibleScheduleRange,
  weekDays,
  weekEventBox,
  WEEK_END_MINUTES,
  WEEK_START_MINUTES,
  type ScheduleView,
} from "@/lib/scheduleCalendarHelpers";
import { teamMemberDisplayName } from "../../team/teamHelpers";
import { VisitAdminTabs } from "../VisitAdminTabs";

type WindowDraft = { start_time: string; end_time: string };

const DEFAULT_WINDOW: WindowDraft = { start_time: "09:00", end_time: "12:00" };

const LEGEND_EVENT_TYPES = [
  "availability",
  "renewal_visit",
  "maintenance_visit",
  "day_off",
] as const;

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

function eventTimeLabel(event: ScheduleEvent, locale: "fr" | "en"): string {
  if (event.type === "day_off") {
    return locale === "fr" ? "Congé" : "Day off";
  }
  const start = formatTorontoTime(event.starts_at, locale);
  const end = formatTorontoTime(event.ends_at, locale);
  if (start && end) return `${start}–${end}`;
  return start ?? event.title;
}

function eventChipLabel(event: ScheduleEvent, locale: "fr" | "en"): string {
  if (event.type === "availability" || event.type === "day_off") {
    return eventTimeLabel(event, locale);
  }
  const time = formatTorontoTime(event.starts_at, locale);
  const place = [event.building_name, event.unit_number].filter(Boolean).join(" ");
  return [time, event.title, place].filter(Boolean).join(" · ");
}

export default function SchedulingCalendarPage() {
  const router = useRouter();
  const { locale } = useAdminLocaleContext();
  const fr = locale === "fr";
  const [me, setMe] = useState<AdminUser | null>(null);
  const [janitors, setJanitors] = useState<AdminUser[]>([]);
  const [janitorId, setJanitorId] = useState<number | null>(null);
  const [view, setView] = useState<ScheduleView>("month");
  const [cursor, setCursor] = useState(todayCursor);
  const [events, setEvents] = useState<ScheduleEvent[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [promptReason, setPromptReason] = useState<string | null>(null);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [dayOff, setDayOff] = useState(false);
  const [windows, setWindows] = useState<WindowDraft[]>([DEFAULT_WINDOW]);
  const [formError, setFormError] = useState<string | null>(null);
  const dragAnchor = useRef<string | null>(null);
  const dragging = useRef(false);

  const isSuper = Boolean(me?.is_super_admin);
  const queryJanitorId = isSuper ? janitorId : null;
  const weekdayLabels = fr ? WEEKDAY_LABELS_FR : WEEKDAY_LABELS;
  const visibleDays = useMemo(
    () => (view === "month" ? monthGridDays(cursor) : weekDays(cursor)),
    [view, cursor]
  );
  const grouped = useMemo(() => groupScheduleEventsByDay(events), [events]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const hoursValidationError = useMemo(
    () => (dayOff ? null : weeklyHoursSaveError([windows], locale)),
    [dayOff, windows, locale]
  );

  const loadSchedule = useCallback(
    async (targetId: number | null, superAdmin: boolean, nextView: ScheduleView, nextCursor: string) => {
      const range = visibleScheduleRange(nextView, nextCursor);
      const feed = await getRenewalSchedule(
        range.start,
        range.end,
        superAdmin ? targetId : null
      );
      setEvents(feed.events);
      if (superAdmin && targetId == null) setJanitorId(feed.janitor_id);
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const user = await adminMe();
        if (cancelled) return;
        setMe(user);
        getAvailabilityPrompt()
          .then((prompt) => {
            if (!cancelled) setPromptReason(prompt.needed ? prompt.reason : null);
          })
          .catch(() => {
            if (!cancelled) setPromptReason(null);
          });
        if (!canAccessRenewalVisits(user)) {
          setError(fr ? "Vous n’avez pas accès à la planification." : "You do not have access to scheduling.");
          return;
        }
        if (user.is_super_admin) {
          const [users, settings] = await Promise.all([
            listAdminUsers(),
            listRenewalVisitSettings(),
          ]);
          if (cancelled) return;
          const enabled = new Set(
            settings
              .filter((row) => row.renewals_visits_enabled)
              .map((row) => row.admin_user_id)
          );
          const options = users.filter(
            (row) =>
              row.active && showsRenewalVisitsSwitch(row) && enabled.has(row.id)
          );
          setJanitors(options);
          const first = options[0]?.id ?? null;
          setJanitorId(first);
          if (first != null) await loadSchedule(first, true, view, cursor);
        } else {
          await loadSchedule(null, false, view, cursor);
        }
      } catch (e) {
        if (!cancelled) {
          setError(
            formatAdminFetchError(
              e,
              locale,
              fr ? "Impossible de charger le calendrier." : "Unable to load the calendar"
            )
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Initial load only; later view/janitor changes reload explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadSchedule]);

  const reload = async (
    nextView: ScheduleView = view,
    nextCursor: string = cursor,
    nextJanitor: number | null = queryJanitorId
  ) => {
    setLoading(true);
    setError(null);
    try {
      await loadSchedule(nextJanitor, isSuper, nextView, nextCursor);
    } catch (e) {
      setError(
        formatAdminFetchError(
          e,
          locale,
          fr ? "Impossible de charger le calendrier." : "Unable to load the calendar"
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const changeJanitor = async (nextId: number) => {
    setJanitorId(nextId);
    setSelected([]);
    await reload(view, cursor, nextId);
  };

  const changeView = async (nextView: ScheduleView) => {
    setView(nextView);
    await reload(nextView, cursor);
  };

  const moveCursor = async (delta: number) => {
    const next = view === "month" ? shiftMonth(cursor, delta) : shiftWeek(cursor, delta);
    setCursor(next);
    await reload(view, next);
  };

  const selectDay = (day: string, shiftKey: boolean) => {
    if (shiftKey && selected.length > 0) {
      const anchor = selected[0];
      setSelected(daysInclusive(anchor, day));
      return;
    }
    setSelected([day]);
  };

  const onDayPointerDown = (day: string, shiftKey: boolean) => {
    dragging.current = true;
    dragAnchor.current = shiftKey && selected.length > 0 ? selected[0] : day;
    selectDay(day, shiftKey);
  };

  const onDayPointerEnter = (day: string) => {
    if (!dragging.current || !dragAnchor.current) return;
    setSelected(daysInclusive(dragAnchor.current, day));
  };

  useEffect(() => {
    const stop = () => {
      dragging.current = false;
    };
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, []);

  const openHours = () => {
    setDayOff(false);
    setWindows([{ ...DEFAULT_WINDOW }]);
    setFormError(null);
    setHoursOpen(true);
  };

  const saveHours = async () => {
    if (selected.length === 0) return;
    if (!dayOff && hoursValidationError) {
      setFormError(hoursValidationError);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await bulkAvailabilityOverrides({
        ...(isSuper && janitorId != null ? { janitor_id: janitorId } : {}),
        dates: selected,
        windows: dayOff
          ? []
          : windows.map((window) => ({
              start_time: window.start_time.slice(0, 5),
              end_time: window.end_time.slice(0, 5),
            })),
        day_off: dayOff,
      });
      setHoursOpen(false);
      await loadSchedule(queryJanitorId, isSuper, view, cursor);
    } catch (e) {
      setFormError(
        saveFailureText(
          e,
          locale,
          fr ? "Impossible d’enregistrer ces heures." : "Unable to save these hours"
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const resetDays = async (days: string[]) => {
    if (days.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      for (const day of days) {
        await clearAvailabilityOverridesForDate(day, queryJanitorId);
      }
      await loadSchedule(queryJanitorId, isSuper, view, cursor);
    } catch (e) {
      setError(
        saveFailureText(
          e,
          locale,
          fr
            ? "Impossible de rétablir les heures habituelles."
            : "Unable to reset to usual hours"
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const openEvent = (event: ScheduleEvent) => {
    const href = scheduleEventHref(event);
    if (href) router.push(href);
  };

  const renderEvent = (event: ScheduleEvent, week = false) => {
    const href = scheduleEventHref(event);
    const className = `${week ? "schedule-week-event" : "schedule-event"} ${scheduleEventClass(event.type)}`;
    const label = eventChipLabel(event, locale);
    if (href) {
      return (
        <button
          key={`${event.type}-${event.starts_at}-${event.visit_id ?? event.ticket_id ?? event.title}`}
          type="button"
          className={className}
          title={label}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            openEvent(event);
          }}
        >
          {label}
        </button>
      );
    }
    return (
      <span
        key={`${event.type}-${event.starts_at}-${event.title}`}
        className={className}
        title={label}
      >
        {label}
      </span>
    );
  };

  if (me && !canAccessRenewalVisits(me)) {
    return (
      <div>
        <h1 className={adminUi.pageTitle}>{fr ? "Planification" : "Scheduling"}</h1>
        <p className={`${adminUi.alertError} mt-4`}>
          {fr ? "Vous n’avez pas accès à la planification." : "You do not have access to scheduling."}
        </p>
      </div>
    );
  }

  const today = todayCursor();
  const weekHours = Array.from(
    { length: (WEEK_END_MINUTES - WEEK_START_MINUTES) / 60 + 1 },
    (_, index) => WEEK_START_MINUTES / 60 + index
  );

  return (
    <div>
      <h1 className={adminUi.pageTitle}>{fr ? "Planification" : "Scheduling"}</h1>
      <p className={adminUi.pageSubtitle}>
        {fr
          ? "Voyez les disponibilités, les visites et les congés. Cliquez un jour, ou glissez pour en choisir plusieurs."
          : "See availability, visits, and days off. Click a day, or drag to select several days."}
      </p>
      <div className="mt-5">
        <VisitAdminTabs />
      </div>

      {error ? <p className={`${adminUi.alertError} mb-4`}>{error}</p> : null}
      {promptReason ? (
        <p className={`${adminUi.alertWarn} mb-4`}>
          {promptReason === "month_end"
            ? fr
              ? "Indiquez vos disponibilités pour les 7 premiers jours du mois prochain."
              : "Set your availability for the first 7 days of next month."
            : fr
              ? "Aucune disponibilité dans les 5 prochains jours. Ajoutez des plages."
              : "No availability in the next 5 days. Please add times."}
        </p>
      ) : null}

      {isSuper ? (
        <label className="mb-6 block max-w-md">
          <span className={adminUi.fieldLabel}>{fr ? "Concierge" : "Janitor"}</span>
          <select
            className={adminUi.input}
            value={janitorId ?? ""}
            onChange={(e) => void changeJanitor(Number(e.target.value))}
            disabled={loading || janitors.length === 0}
          >
            {janitors.length === 0 ? (
              <option value="">
                {fr ? "Aucun concierge n’a les visites activées" : "No janitors have visits turned on"}
              </option>
            ) : (
              janitors.map((janitor) => (
                <option key={janitor.id} value={janitor.id}>
                  {teamMemberDisplayName(janitor)}
                </option>
              ))
            )}
          </select>
        </label>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={view === "month" ? adminUi.chipActive : adminUi.chip}
          onClick={() => void changeView("month")}
        >
          {fr ? "Mois" : "Month"}
        </button>
        <button
          type="button"
          className={view === "week" ? adminUi.chipActive : adminUi.chip}
          onClick={() => void changeView("week")}
        >
          {fr ? "Semaine" : "Week"}
        </button>
        <button type="button" className={adminUi.btnSecondary} onClick={() => void moveCursor(-1)}>
          {fr ? "Précédent" : "Previous"}
        </button>
        <button
          type="button"
          className={adminUi.btnSecondary}
          onClick={() => {
            const next = todayCursor();
            setCursor(next);
            void reload(view, next);
          }}
        >
          {fr ? "Aujourd’hui" : "Today"}
        </button>
        <button type="button" className={adminUi.btnSecondary} onClick={() => void moveCursor(1)}>
          {fr ? "Suivant" : "Next"}
        </button>
        <p className="ml-1 text-sm font-semibold">
          {view === "month" ? formatMonthTitle(cursor, locale) : formatWeekTitle(cursor, locale)}
        </p>
      </div>

      <div className="schedule-legend mb-4">
        {LEGEND_EVENT_TYPES.map((type) => (
          <span key={type}>
            <i className={scheduleEventClass(type)} />
            {scheduleEventLabel(type, locale)}
          </span>
        ))}
      </div>

      {selected.length > 0 ? (
        <div className={`${adminUi.cardPad} mb-4 flex flex-wrap items-center gap-2`}>
          <p className="text-sm">
            {selected.length === 1
              ? formatPreviewDay(selected[0], locale)
              : fr
                ? `${selected.length} jours sélectionnés`
                : `${selected.length} days selected`}
          </p>
          <button type="button" className={adminUi.btnPrimary} onClick={openHours} disabled={saving}>
            {fr ? "Définir les heures" : "Set hours"}
          </button>
          <button
            type="button"
            className={adminUi.btnSecondary}
            disabled={saving}
            onClick={() => void resetDays(selected)}
          >
            {fr ? "Rétablir les heures habituelles" : "Reset to usual hours"}
          </button>
        </div>
      ) : null}

      {loading ? <p className={adminUi.empty}>{fr ? "Chargement du calendrier…" : "Loading calendar…"}</p> : null}

      {!loading && (!isSuper || janitorId != null) && view === "month" ? (
        <div className="schedule-cal">
          <div className="schedule-cal-weekdays">
            {weekdayLabels.map((label) => (
              <span key={label}>{label.slice(0, 3)}</span>
            ))}
          </div>
          <div className="schedule-cal-month">
            {visibleDays.map((day) => {
              const dayEvents = grouped.get(day) ?? [];
              const shown = dayEvents.slice(0, 4);
              const extra = dayEvents.length - shown.length;
              const classes = [
                "schedule-cal-day",
                isSameMonth(day, cursor) ? "" : "schedule-cal-day-muted",
                day === today ? "schedule-cal-day-today" : "",
                selectedSet.has(day) ? "schedule-cal-day-selected" : "",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <div
                  key={day}
                  role="button"
                  tabIndex={0}
                  aria-label={formatPreviewDay(day, locale)}
                  aria-pressed={selectedSet.has(day)}
                  className={classes}
                  onPointerDown={(e) => onDayPointerDown(day, e.shiftKey)}
                  onPointerEnter={() => onDayPointerEnter(day)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      selectDay(day, e.shiftKey);
                    }
                  }}
                >
                  <div className="mb-1 flex items-center justify-between gap-1">
                    <span className="schedule-cal-daynum">{Number(day.slice(8))}</span>
                    {dayEvents.some((event) => event.source === "date") ? (
                      <button
                        type="button"
                        className="text-[10px] text-[var(--ml-steel)] underline"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          void resetDays([day]);
                        }}
                      >
                        {fr ? "Rétablir" : "Reset"}
                      </button>
                    ) : null}
                  </div>
                  {shown.map((event) => renderEvent(event))}
                  {extra > 0 ? (
                    <p className="text-[10px] text-[var(--ml-steel)]">
                      {fr ? `+${extra} de plus` : `+${extra} more`}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {!loading && (!isSuper || janitorId != null) && view === "week" ? (
        <div className="schedule-cal overflow-x-auto">
          <div className="schedule-week min-w-[52rem]">
            <div className="schedule-week-head" />
            {visibleDays.map((day) => (
              <button
                key={day}
                type="button"
                className={`schedule-week-head ${selectedSet.has(day) ? "schedule-cal-day-selected" : ""}`}
                onPointerDown={(e) => onDayPointerDown(day, e.shiftKey)}
                onPointerEnter={() => onDayPointerEnter(day)}
              >
                <div>{formatPreviewDay(day, locale)}</div>
                {(grouped.get(day) ?? [])
                  .filter((event) => event.type === "day_off")
                  .map((event) => renderEvent(event))}
                {(grouped.get(day) ?? []).some((event) => event.source === "date") ? (
                  <span
                    className="mt-1 block text-[10px] underline"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      void resetDays([day]);
                    }}
                  >
                    {fr ? "Rétablir" : "Reset"}
                  </span>
                ) : null}
              </button>
            ))}
            <div className="schedule-week-hours">
              {weekHours.map((hour) => (
                <div
                  key={hour}
                  className="schedule-week-hour"
                  style={{
                    top: `${((hour * 60 - WEEK_START_MINUTES) / (WEEK_END_MINUTES - WEEK_START_MINUTES)) * 100}%`,
                  }}
                >
                  {hour}:00
                </div>
              ))}
            </div>
            {visibleDays.map((day) => (
              <div
                key={`col-${day}`}
                className={`schedule-week-col ${selectedSet.has(day) ? "schedule-cal-day-selected" : ""}`}
                onPointerDown={(e) => onDayPointerDown(day, e.shiftKey)}
                onPointerEnter={() => onDayPointerEnter(day)}
              >
                {(grouped.get(day) ?? [])
                  .filter((event) => event.type !== "day_off")
                  .map((event) => {
                    const box = weekEventBox(event.starts_at, event.ends_at);
                    if (!box) return null;
                    const href = scheduleEventHref(event);
                    const className = `schedule-week-event ${scheduleEventClass(event.type)}`;
                    const style = { top: `${box.top}%`, height: `${box.height}%` };
                    const label = eventChipLabel(event, locale);
                    if (href) {
                      return (
                        <button
                          key={`${event.type}-${event.starts_at}-${event.visit_id ?? event.ticket_id}`}
                          type="button"
                          className={className}
                          style={style}
                          title={label}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            openEvent(event);
                          }}
                        >
                          {label}
                        </button>
                      );
                    }
                    return (
                      <span
                        key={`${event.type}-${event.starts_at}-${event.title}`}
                        className={className}
                        style={style}
                        title={label}
                      >
                        {label}
                      </span>
                    );
                  })}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {hoursOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className={`${adminUi.cardPad} w-full max-w-lg`}>
            <h2 className={adminUi.sectionTitle}>
              {fr ? "Définir les heures" : "Set hours"}
            </h2>
            <p className="mt-1 text-sm text-[var(--ml-steel)]">
              {selected.length === 1
                ? formatPreviewDay(selected[0], locale)
                : fr
                  ? `${selected.length} jours`
                  : `${selected.length} days`}
            </p>
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={dayOff}
                onChange={(e) => {
                  setDayOff(e.target.checked);
                  setFormError(null);
                }}
              />
              {fr ? "Congé" : "Day off"}
            </label>
            {!dayOff ? (
              <div className="mt-4 space-y-3">
                {windows.map((window, index) => (
                  <div key={index} className="flex flex-wrap items-end gap-2">
                    <label className="block">
                      <span className={adminUi.fieldLabel}>{fr ? "Début" : "Start"}</span>
                      <input
                        type="time"
                        className={adminUi.input}
                        value={window.start_time}
                        onChange={(e) =>
                          setWindows((current) =>
                            current.map((row, rowIndex) =>
                              rowIndex === index
                                ? { ...row, start_time: e.target.value }
                                : row
                            )
                          )
                        }
                      />
                    </label>
                    <label className="block">
                      <span className={adminUi.fieldLabel}>{fr ? "Fin" : "End"}</span>
                      <input
                        type="time"
                        className={adminUi.input}
                        value={window.end_time}
                        onChange={(e) =>
                          setWindows((current) =>
                            current.map((row, rowIndex) =>
                              rowIndex === index
                                ? { ...row, end_time: e.target.value }
                                : row
                            )
                          )
                        }
                      />
                    </label>
                    {windows.length > 1 ? (
                      <button
                        type="button"
                        className={adminUi.btnGhost}
                        onClick={() =>
                          setWindows((current) =>
                            current.filter((_, rowIndex) => rowIndex !== index)
                          )
                        }
                      >
                        {fr ? "Retirer" : "Remove"}
                      </button>
                    ) : null}
                  </div>
                ))}
                <button
                  type="button"
                  className={adminUi.btnSecondary}
                  onClick={() => setWindows((current) => [...current, { ...DEFAULT_WINDOW }])}
                >
                  {fr ? "Ajouter une plage" : "Add a window"}
                </button>
              </div>
            ) : null}
            {formError || hoursValidationError ? (
              <p className={`${adminUi.alertError} mt-4`}>
                {formError || hoursValidationError}
              </p>
            ) : null}
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                className={adminUi.btnPrimary}
                disabled={saving || Boolean(!dayOff && hoursValidationError)}
                onClick={() => void saveHours()}
              >
                {saving ? (fr ? "Enregistrement…" : "Saving…") : fr ? "Enregistrer" : "Save"}
              </button>
              <button
                type="button"
                className={adminUi.btnSecondary}
                onClick={() => setHoursOpen(false)}
              >
                {fr ? "Annuler" : "Cancel"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
