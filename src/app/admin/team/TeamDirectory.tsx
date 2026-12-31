"use client";

import { userRoles } from "@/lib/maintenanceAdmin";

import { useMemo, useState } from "react";
import type { AdminUser, BuildingAdmin } from "@/lib/adminApi";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { adminUi } from "@/lib/adminUi";
import type { Locale } from "@/lib/i18n";
import { showsRenewalVisitsSwitch } from "@/lib/renewalPilotHelpers";
import { RenewalVisitsSwitch } from "./RenewalVisitsSwitch";
import {
  doorCodeStatus,
  matchesTeamFilter,
  matchesTeamSearch,
  teamMemberDisplayName,
  teamRoleBadgeClass,
  teamRoleBadgeLabel,
  type TeamRoleFilter,
} from "./teamHelpers";

const FILTERS: { id: TeamRoleFilter; labelKey: AdminMessageKey }[] = [
  { id: "all", labelKey: "teamFilterAll" },
  { id: "super", labelKey: "teamFilterSuper" },
  { id: "property", labelKey: "teamFilterProperty" },
  { id: "maintenance", labelKey: "teamFilterMaintenance" },
  { id: "workers", labelKey: "teamFilterWorkers" },
  { id: "agents", labelKey: "teamFilterAgents" },
];

export function TeamDirectory({
  users,
  buildings,
  t,
  locale,
  onEdit,
  onDeactivate,
  onReactivate,
  onDelete,
  visitSettings,
  visitSavingId,
  visitErrors,
  onVisitToggle,
}: {
  users: AdminUser[];
  buildings: BuildingAdmin[];
  t: (key: AdminMessageKey) => string;
  locale: Locale;
  onEdit: (user: AdminUser) => void;
  onDeactivate: (user: AdminUser) => void;
  onReactivate: (user: AdminUser) => void;
  onDelete: (user: AdminUser) => void;
  visitSettings: Record<number, boolean> | null;
  visitSavingId: number | null;
  visitErrors: Record<number, string>;
  onVisitToggle: (user: AdminUser, next: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TeamRoleFilter>("all");

  const buildingNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const b of buildings) map.set(b.id, b.name);
    return map;
  }, [buildings]);

  const filtered = useMemo(
    () =>
      users.filter(
        (u) => matchesTeamFilter(u, filter) && matchesTeamSearch(u, query)
      ),
    [users, filter, query]
  );

  return (
    <div className="mt-6 space-y-4">
      <label className="block">
        <span className="sr-only">{t("teamSearchPlaceholder")}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("teamSearchPlaceholder")}
          className={adminUi.input}
          autoComplete="off"
        />
      </label>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={
              (filter === f.id ? adminUi.chipActive : adminUi.chip) +
              " whitespace-nowrap"
            }
            onClick={() => setFilter(f.id)}
          >
            {t(f.labelKey)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className={adminUi.empty}>{t("teamEmpty")}</p>
      ) : (
        <ul className={`${adminUi.list} space-y-3`}>
          {filtered.map((user) => {
            const buildingIds = user.janitor_building_ids ?? [];
            const isAgent = user.maintenance_role === "rental_agent";
            const showBuildings =
              (isAgent || userRoles(user).includes("property_administrator")) &&
              buildingIds.length > 0;
            const code = isAgent ? doorCodeStatus(user) : null;

            return (
              <li
                key={user.id}
                className={`${adminUi.cardPad} flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between`}
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <p className="truncate font-semibold text-[var(--ml-ink)]">
                      {teamMemberDisplayName(user)}
                    </p>
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold ${teamRoleBadgeClass(user)}`}
                    >
                      {teamRoleBadgeLabel(user, locale, t)}
                    </span>
                    {!user.active ? (
                      <span className="inline-flex rounded-md bg-[var(--ml-paper)] px-2 py-0.5 text-xs font-semibold text-[var(--ml-steel)]">
                        {t("teamInactive")}
                      </span>
                    ) : null}
                  </div>
                  <p className="break-all text-sm text-[var(--ml-steel)]">
                    {user.email}
                  </p>
                  {isAgent ? (
                    <p className="text-sm text-[var(--ml-steel)]">
                      {[user.agent_agency, user.agent_phone].filter(Boolean).join(" · ")}
                      {user.agent_app_access === false ? ` · ${t("teamAgentAccessOff")}` : ""}
                    </p>
                  ) : null}
                  {code?.kind === "expired" ? (
                    <span className="inline-flex rounded-md bg-[#fbe4e4] px-2 py-0.5 text-xs font-semibold text-[#9b1c1c]">
                      {t("teamAgentDoorCodeExpiredShort")}
                    </span>
                  ) : code?.kind === "valid" ? (
                    <span className="inline-flex rounded-md bg-[var(--ml-paper)] px-2 py-0.5 text-xs text-[var(--ml-steel)]">
                      {t("teamAgentDoorCodeRenewBy")} {code.renewBy}
                    </span>
                  ) : code?.kind === "none" ? (
                    <span className="inline-flex rounded-md bg-[var(--ml-paper)] px-2 py-0.5 text-xs text-[var(--ml-steel)]">
                      {t("teamAgentNoDoorCode")}
                    </span>
                  ) : null}
                  {showBuildings ? (
                    <div className="flex flex-wrap gap-1.5">
                      {buildingIds.map((id) => (
                        <span
                          key={id}
                          className="inline-flex rounded-md border border-[var(--ml-line)] bg-[var(--ml-paper)] px-2 py-0.5 text-xs text-[var(--ml-ink)]"
                        >
                          {buildingNameById.get(id) ?? `#${id}`}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {visitSettings && showsRenewalVisitsSwitch(user) ? (
                    <RenewalVisitsSwitch
                      enabled={visitSettings[user.id] ?? false}
                      saving={visitSavingId === user.id}
                      error={visitErrors[user.id] ?? null}
                      t={t}
                      onChange={(next) => onVisitToggle(user, next)}
                    />
                  ) : null}
                </div>
                {user.active ? (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      className={adminUi.btnSecondary + " !px-3 !py-1.5 !text-xs"}
                      onClick={() => onEdit(user)}
                    >
                      {t("teamEdit")}
                    </button>
                    <button
                      type="button"
                      className={adminUi.btnDanger + " !px-3 !py-1.5 !text-xs"}
                      onClick={() => onDeactivate(user)}
                    >
                      {t("teamDeactivate")}
                    </button>
                  </div>
                ) : (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      className={adminUi.btnSecondary + " !px-3 !py-1.5 !text-xs"}
                      onClick={() => onEdit(user)}
                    >
                      {t("teamEdit")}
                    </button>
                    <button
                      type="button"
                      className={adminUi.btnPrimary + " !px-3 !py-1.5 !text-xs"}
                      onClick={() => onReactivate(user)}
                    >
                      {t("teamReactivate")}
                    </button>
                    <button
                      type="button"
                      className={adminUi.btnDanger + " !px-3 !py-1.5 !text-xs"}
                      onClick={() => onDelete(user)}
                    >
                      {t("teamDelete")}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
