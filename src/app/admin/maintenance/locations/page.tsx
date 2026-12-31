"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  MaintenanceLocationAdmin,
  MaintenanceLocationDecision,
  UnitAdmin,
  decideMaintenanceLocation,
  listMaintenanceLocationsAdmin,
  listUnitsAdmin,
  setMaintenanceLocationVericlock,
} from "@/lib/adminApi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { adminUi } from "@/lib/adminUi";
import {
  locationOptionValue,
  parseLocationOption,
  unitOptionValue,
} from "@/lib/maintenanceLocations";
import { useAdminLocaleContext } from "../../AdminLocaleContext";

function PendingLocation({
  item,
  saved,
  busy,
  onDecide,
}: {
  item: MaintenanceLocationAdmin;
  saved: MaintenanceLocationAdmin[];
  busy: boolean;
  onDecide: (body: MaintenanceLocationDecision) => void;
}) {
  const { t } = useAdminLocaleContext();
  const [label, setLabel] = useState(item.label);
  const [existing, setExisting] = useState("");
  const [units, setUnits] = useState<UnitAdmin[]>([]);

  useEffect(() => {
    let cancelled = false;
    listUnitsAdmin(item.building_id)
      .then((data) => {
        if (!cancelled) setUnits(data.filter((u) => u.active));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [item.building_id]);

  const applyExisting = () => {
    const picked = parseLocationOption(existing);
    if (!picked) return;
    onDecide(
      picked.type === "unit"
        ? { action: "use_existing", existing_unit_id: picked.id }
        : { action: "use_existing", existing_location_id: picked.id }
    );
  };

  return (
    <li className={`${adminUi.card} ${adminUi.cardPad} space-y-3`}>
      <div>
        <p className="font-semibold text-[var(--ml-ink)]">
          {item.building_name} · {item.label}
        </p>
        <p className="mt-0.5 text-xs text-[var(--ml-steel)]">
          {t("maintenanceLocationMeta")
            .replace("{count}", String(item.ticket_count))
            .replace("{email}", item.proposed_by_email ?? "—")}
          {item.latest_ticket_id != null ? (
            <>
              {" · "}
              <Link href={`/admin/maintenance/${item.latest_ticket_id}`} className={adminUi.link}>
                {t("maintenanceLocationOpenTicket").replace(
                  "{id}",
                  String(item.latest_ticket_id)
                )}
              </Link>
            </>
          ) : null}
        </p>
      </div>

      <label className="block text-sm text-[var(--ml-steel)]">
        {t("maintenanceLocationName")}
        <input
          maxLength={120}
          className={adminUi.input}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          disabled={busy}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={adminUi.btnPrimary}
          disabled={busy || !label.trim()}
          onClick={() => onDecide({ action: "save", label: label.trim() })}
        >
          {t("maintenanceLocationSave")}
        </button>
        <button
          type="button"
          className={adminUi.btnSecondary}
          disabled={busy}
          onClick={() => onDecide({ action: "dont_save" })}
        >
          {t("maintenanceLocationDontSave")}
        </button>
      </div>

      <label className="block text-sm text-[var(--ml-steel)]">
        {t("maintenanceLocationChooseExisting")}
        <select
          className={adminUi.input}
          value={existing}
          onChange={(e) => setExisting(e.target.value)}
          disabled={busy}
        >
          <option value="">{t("maintenanceSelectLocation")}</option>
          {saved.length > 0 ? (
            <optgroup label={t("maintenanceLocationSaved")}>
              {saved.map((l) => (
                <option key={l.id} value={locationOptionValue(l.id)}>
                  {l.label}
                </option>
              ))}
            </optgroup>
          ) : null}
          {units.length > 0 ? (
            <optgroup label={t("maintenanceLocationUnits")}>
              {units.map((u) => (
                <option key={u.id} value={unitOptionValue(u.id)}>
                  #{u.unit_number}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </label>
      {existing ? (
        <button
          type="button"
          className={adminUi.btnSecondary}
          disabled={busy}
          onClick={applyExisting}
        >
          {t("maintenanceLocationUseExisting")}
        </button>
      ) : null}
    </li>
  );
}

export default function MaintenanceLocationsPage() {
  const { t, locale } = useAdminLocaleContext();
  const [items, setItems] = useState<MaintenanceLocationAdmin[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setItems(await listMaintenanceLocationsAdmin());
  }, []);

  useEffect(() => {
    load().catch((e) => setError(formatAdminFetchError(e, locale, t("maintenanceError"))));
  }, [load, locale, t]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
    } catch (e) {
      setError(formatAdminFetchError(e, locale, t("maintenanceError")));
    } finally {
      setBusy(false);
    }
  };

  const pending = items?.filter((i) => i.status === "pending") ?? [];
  const saved = items?.filter((i) => i.status === "saved") ?? [];
  const toAdd = saved.filter((i) => !i.vericlock_added_at);
  const added = saved.filter((i) => i.vericlock_added_at);

  const vericlockList = (rows: MaintenanceLocationAdmin[], markAdded: boolean) => (
    <ul className={`${adminUi.card} divide-y divide-[#e7e0d6] px-4`}>
      {rows.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <span className="text-sm text-[var(--ml-ink)]">
            {item.building_name} · {item.label}
          </span>
          <button
            type="button"
            className={markAdded ? adminUi.btnSecondary : adminUi.btnGhost}
            disabled={busy}
            onClick={() =>
              void run(() => setMaintenanceLocationVericlock(item.id, markAdded))
            }
          >
            {t(markAdded ? "maintenanceLocationMarkAdded" : "maintenanceLocationUndoAdded")}
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <p className="mb-2">
        <Link href="/admin/maintenance" className={adminUi.link}>
          {t("maintenanceBack")}
        </Link>
      </p>
      <h1 className={adminUi.pageTitle}>{t("maintenanceLocationsTitle")}</h1>
      <p className={`${adminUi.pageSubtitle} mt-2`}>{t("maintenanceLocationsHint")}</p>
      {error ? <p className={`${adminUi.alertError} mt-4`}>{error}</p> : null}
      {items === null ? (
        error ? null : <p className="mt-6 text-sm text-[var(--ml-steel)]">{t("loading")}</p>
      ) : (
        <div className="max-w-2xl">
          <section className={adminUi.sectionGap}>
            <h2 className={adminUi.sectionTitle}>{t("maintenanceLocationsToApprove")}</h2>
            {pending.length === 0 ? (
              <p className="text-sm text-[var(--ml-steel)]">
                {t("maintenanceLocationsNoneToApprove")}
              </p>
            ) : (
              <ul className="space-y-4">
                {pending.map((item) => (
                  <PendingLocation
                    key={item.id}
                    item={item}
                    saved={saved.filter((s) => s.building_id === item.building_id)}
                    busy={busy}
                    onDecide={(body) =>
                      void run(() => decideMaintenanceLocation(item.id, body))
                    }
                  />
                ))}
              </ul>
            )}
          </section>

          <section className={adminUi.sectionGap}>
            <h2 className={adminUi.sectionTitle}>{t("maintenanceLocationsToVericlock")}</h2>
            <p className="text-sm text-[var(--ml-steel)]">
              {t("maintenanceLocationsVericlockHint")}
            </p>
            {toAdd.length === 0 ? (
              <p className="text-sm text-[var(--ml-steel)]">
                {t("maintenanceLocationsNoneToVericlock")}
              </p>
            ) : (
              vericlockList(toAdd, true)
            )}
          </section>

          {added.length > 0 ? (
            <section className={adminUi.sectionGap}>
              <h2 className={adminUi.sectionTitle}>{t("maintenanceLocationsInVericlock")}</h2>
              {vericlockList(added, false)}
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}
