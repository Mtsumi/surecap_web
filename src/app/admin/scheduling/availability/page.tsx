"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAdminLocaleContext } from "../../AdminLocaleContext";
import { adminMe, type AdminUser } from "@/lib/adminApi";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import {
  canAccessScheduling,
  canEditSchedulingPerson,
  canPickJanitorAvailability,
} from "@/lib/maintenanceAdmin";
import {
  addAvailabilityOverride,
  deleteAvailabilityOverride,
  getAvailabilitySlots,
  listAvailabilityJanitors,
  listAvailabilityOverrides,
  type AvailabilityJanitor,
  type AvailabilitySlot,
  type DateOverride,
} from "@/lib/renewalBookingApi";
import {
  formatPreviewDay,
  formatTorontoTime,
  groupSlotsByTorontoDay,
  nextTorontoDays,
} from "@/lib/renewalVisitHelpers";
import { SchedulingTabs } from "../SchedulingTabs";

export default function SchedulingAvailabilityPage() {
  const { locale } = useAdminLocaleContext();
  const [me, setMe] = useState<AdminUser | null>(null);
  const [janitors, setJanitors] = useState<AvailabilityJanitor[]>([]);
  const [janitorId, setJanitorId] = useState<number | null>(null);
  const [overrides, setOverrides] = useState<DateOverride[]>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [overrideDate, setOverrideDate] = useState("");
  const [overrideMode, setOverrideMode] = useState<"block" | "custom">("block");
  const [customStart, setCustomStart] = useState("09:00");
  const [customEnd, setCustomEnd] = useState("12:00");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canPick = canPickJanitorAvailability(me);
  const canEdit = canEditSchedulingPerson(me, canPick ? janitorId : me?.id);
  const queryJanitorId = canPick ? janitorId : null;

  const loadAvailability = useCallback(async (targetId: number | null, pick: boolean) => {
    const janitorQuery = pick ? targetId : null;
    const [overrideRows, preview] = await Promise.all([
      listAvailabilityOverrides(janitorQuery),
      getAvailabilitySlots(janitorQuery),
    ]);
    setOverrides(overrideRows);
    setSlots(preview.slots);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const user = await adminMe();
        if (cancelled) return;
        setMe(user);
        if (!canAccessScheduling(user)) {
          setError("You do not have access to visit hours.");
          return;
        }
        if (canPickJanitorAvailability(user)) {
          const options = await listAvailabilityJanitors();
          if (cancelled) return;
          setJanitors(options);
          setJanitorId(user.id);
          await loadAvailability(user.id, true);
        } else {
          await loadAvailability(null, false);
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
  }, [loadAvailability]);

  const days = useMemo(() => nextTorontoDays(14), []);
  const grouped = useMemo(() => groupSlotsByTorontoDay(slots), [slots]);

  const changeJanitor = async (nextId: number) => {
    setJanitorId(nextId);
    setLoading(true);
    setError(null);
    try {
      await loadAvailability(nextId, true);
    } catch (e) {
      setError(formatAdminFetchError(e, "en", "Unable to load visit hours"));
    } finally {
      setLoading(false);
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

  if (me && !canAccessScheduling(me)) {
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
        {locale === "fr" ? "Mes disponibilités" : "My availability"}
      </h1>
      <p className={adminUi.pageSubtitle}>
        {locale === "fr"
          ? "Bloquez un jour ou changez les heures d’une date. Le calendrier montre le mois."
          : "Block a day or change hours for one date. The calendar shows the month."}
      </p>
      <p className="mt-1 text-sm text-[var(--ml-steel)]">
        {locale === "fr"
          ? "Toutes les heures sont à l’heure de Montréal (HE)."
          : "All times are Montreal time (ET)."}
      </p>
      <div className="mt-5">
        <SchedulingTabs />
      </div>

      {error ? <p className={`${adminUi.alertError} mb-4`}>{error}</p> : null}

      {canPick ? (
        <label className="mb-6 block max-w-md">
          <span className={adminUi.fieldLabel}>
            {locale === "fr" ? "Personne" : "Person"}
          </span>
          <select
            className={adminUi.input}
            value={janitorId ?? ""}
            onChange={(e) => void changeJanitor(Number(e.target.value))}
            disabled={loading}
          >
            {me ? <option value={me.id}>{locale === "fr" ? "Moi" : "Me"}</option> : null}
            {janitors
              .filter((janitor) => janitor.id !== me?.id)
              .map((janitor) => (
                <option key={janitor.id} value={janitor.id}>
                  {janitor.display_name || janitor.email}
                </option>
              ))}
          </select>
        </label>
      ) : null}
      {canPick && !canEdit ? (
        <p className={`${adminUi.pageSubtitle} mb-4`}>
          {locale === "fr" ? "Consultation seulement." : "View only."}
        </p>
      ) : null}

      {loading ? <p className={adminUi.empty}>Loading hours…</p> : null}

      {!loading && (!canPick || janitorId != null) ? (
        <div className="space-y-6">
          <section className={adminUi.cardPad}>
            <h2 className={adminUi.sectionTitle}>Date overrides</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className={adminUi.fieldLabel}>Date</span>
                <input
                  type="date"
                  className={adminUi.input}
                  value={overrideDate}
                  disabled={!canEdit}
                  onChange={(e) => setOverrideDate(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={adminUi.fieldLabel}>Override</span>
                <select
                  className={adminUi.input}
                  value={overrideMode}
                  disabled={!canEdit}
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
                      disabled={!canEdit}
                      onChange={(e) => setCustomStart(e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className={adminUi.fieldLabel}>End</span>
                    <input
                      type="time"
                      className={adminUi.input}
                      value={customEnd}
                      disabled={!canEdit}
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
