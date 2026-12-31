"use client";

import { FormEvent, useState } from "react";
import { AdminUser, BuildingAdmin, updateAdminUser } from "@/lib/adminApi";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import type { Locale } from "@/lib/i18n";
import {
  AgentFields,
  agentFormFromUser,
  agentPayload,
  BuildingsChecklist,
  ExtraAccessFields,
  RoleAccessPicker,
  RoleChangeHistory,
  TeamModalShell,
  type AgentFormState,
} from "./TeamShared";
import {
  accessAllowsExtraRoles,
  accessFromUser,
  accessNeedsBuildings,
  accessToApiFields,
  extraRolesFromUser,
  parseLoginEmails,
  type TeamAccessValue,
} from "./teamHelpers";

export function EditTeamMemberModal({
  user,
  currentUserId,
  buildings,
  t,
  locale,
  onClose,
  onSaved,
}: {
  user: AdminUser;
  /** Signed-in super admin: they cannot change their own role. */
  currentUserId: number | null;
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
  const [extraRoles, setExtraRoles] = useState<string[]>(() => extraRolesFromUser(user));
  const [loginEmailsText, setLoginEmailsText] = useState(
    (user.login_emails ?? []).join(", ")
  );
  const [agent, setAgent] = useState<AgentFormState>(() => agentFormFromUser(user));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Super admins can change anyone's role except their own.
  const lockedSuper = user.is_super_admin && user.id === currentUserId;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const fields = accessToApiFields(access);
      const effectiveExtras = accessAllowsExtraRoles(access)
        ? extraRoles.filter((r) => r !== fields.maintenance_role)
        : [];
      if (accessNeedsBuildings(access, effectiveExtras) && buildingIds.length === 0) {
        setError(t("teamBuildingsRequired"));
        setBusy(false);
        return;
      }
      await updateAdminUser(user.id, {
        display_name: displayName.trim() || null,
        extra_maintenance_roles: effectiveExtras.length ? effectiveExtras : null,
        janitor_building_ids: accessNeedsBuildings(access, effectiveExtras)
          ? buildingIds
          : null,
        ...(lockedSuper
          ? {}
          : {
              is_super_admin: fields.is_super_admin,
              maintenance_role: fields.maintenance_role,
              ...(access === "rental_agent" ? agentPayload(agent) : {}),
            }),
        login_emails: (() => {
          const emails = parseLoginEmails(loginEmailsText);
          return emails.length ? emails : null;
        })(),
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
          <button
            type="submit"
            form="edit-team-member-form"
            className={adminUi.btnPrimary}
            disabled={busy}
          >
            {busy ? t("loading") : t("teamSaveChanges")}
          </button>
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
            disabled={busy}
          />
        </label>

        <RoleAccessPicker
          value={access}
          onChange={(v) => {
            setAccess(v);
            if (!accessNeedsBuildings(v, extraRoles)) setBuildingIds([]);
          }}
          disabled={busy || lockedSuper}
          lockedSuper={lockedSuper}
          t={t}
          locale={locale}
        />
        {lockedSuper ? (
          <p className="text-xs text-[var(--ml-steel)]">{t("teamLockedSuperHint")}</p>
        ) : null}

        {accessAllowsExtraRoles(access) ? (
          <ExtraAccessFields
            mainRole={access}
            extraRoles={extraRoles}
            onExtraRolesChange={(roles) => {
              setExtraRoles(roles);
              if (!accessNeedsBuildings(access, roles)) setBuildingIds([]);
            }}
            loginEmailsText={loginEmailsText}
            onLoginEmailsTextChange={setLoginEmailsText}
            disabled={busy}
            t={t}
            locale={locale}
          />
        ) : null}

        {!lockedSuper && access === "rental_agent" ? (
          <AgentFields
            value={agent}
            onChange={setAgent}
            user={user}
            disabled={busy || !user.active}
            t={t}
          />
        ) : null}

        {accessNeedsBuildings(access, extraRoles) ? (
          <BuildingsChecklist
            buildings={buildings}
            selectedIds={buildingIds}
            onChange={setBuildingIds}
            disabled={busy}
            t={t}
          />
        ) : null}
      </form>
      <div className="mt-6 border-t border-[var(--ml-line)] pt-4">
        <RoleChangeHistory userId={user.id} t={t} locale={locale} />
      </div>
    </TeamModalShell>
  );
}
