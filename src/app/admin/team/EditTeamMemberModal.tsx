"use client";

import { FormEvent, useState } from "react";
import { AdminUser, BuildingAdmin, updateAdminUser } from "@/lib/adminApi";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import type { Locale } from "@/lib/i18n";
import { BuildingsChecklist, RoleAccessPicker, TeamModalShell } from "./TeamShared";
import {
  accessFromUser,
  accessNeedsBuildings,
  accessToApiFields,
  type TeamAccessValue,
} from "./teamHelpers";

export function EditTeamMemberModal({
  user,
  buildings,
  t,
  locale,
  onClose,
  onSaved,
}: {
  user: AdminUser;
  buildings: BuildingAdmin[];
  t: (key: AdminMessageKey) => string;
  locale: Locale;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(user.display_name ?? "");
  const [access, setAccess] = useState<TeamAccessValue>(() => accessFromUser(user));
  const [buildingIds, setBuildingIds] = useState<number[]>(
    user.janitor_building_ids ?? []
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lockedSuper = user.is_super_admin;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !user.active) return;
    setBusy(true);
    setError(null);
    try {
      const fields = accessToApiFields(access);
      await updateAdminUser(user.id, {
        display_name: displayName.trim() || null,
        ...(lockedSuper
          ? {}
          : {
              maintenance_role: fields.maintenance_role,
              janitor_building_ids: accessNeedsBuildings(access)
                ? buildingIds
                : null,
            }),
      });
      await onSaved();
      onClose();
    } catch (err) {
      setError(formatAdminFetchError(err, locale, t("teamError")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <TeamModalShell
      title={t("teamEditTitle")}
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className={adminUi.btnSecondary}
            onClick={onClose}
            disabled={busy}
          >
            {t("teamCancel")}
          </button>
          {user.active ? (
            <button
              type="submit"
              form="edit-team-member-form"
              className={adminUi.btnPrimary}
              disabled={busy}
            >
              {busy ? t("loading") : t("teamSaveChanges")}
            </button>
          ) : null}
        </div>
      }
    >
      <p className="mb-4 break-all text-sm text-[var(--ml-steel)]">{user.email}</p>
      {error ? <p className={`${adminUi.alertError} mb-4`}>{error}</p> : null}
      <form
        id="edit-team-member-form"
        onSubmit={(e) => void onSubmit(e)}
        className="space-y-4"
        autoComplete="off"
      >
        <label className="block text-sm text-[var(--ml-steel)]">
          {t("teamDisplayName")}
          <input
            type="text"
            name="team_member_display_name_edit"
            autoComplete="off"
            placeholder={t("teamDisplayNamePlaceholder")}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className={adminUi.input}
            disabled={busy || !user.active}
          />
        </label>

        <RoleAccessPicker
          value={access}
          onChange={(v) => {
            setAccess(v);
            if (!accessNeedsBuildings(v)) setBuildingIds([]);
          }}
          disabled={busy || !user.active || lockedSuper}
          lockedSuper={lockedSuper}
          hideSuper={!lockedSuper}
          t={t}
          locale={locale}
        />

        {!lockedSuper && accessNeedsBuildings(access) ? (
          <BuildingsChecklist
            buildings={buildings}
            selectedIds={buildingIds}
            onChange={setBuildingIds}
            disabled={busy || !user.active}
            t={t}
          />
        ) : null}
      </form>
    </TeamModalShell>
  );
}
