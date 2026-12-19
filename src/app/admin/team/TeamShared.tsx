"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  listAdminUserRoleChanges,
  type AdminUser,
  type AdminUserRoleChange,
  type AgentProfileInput,
  type BuildingAdmin,
} from "@/lib/adminApi";
import { formatAdminDateTime } from "@/lib/adminDateTime";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { adminUi } from "@/lib/adminUi";
import type { Locale } from "@/lib/i18n";
import { maintenanceRoleLabel } from "@/lib/maintenanceAdmin";
import {
  EXTRA_ROLE_OPTIONS,
  TEAM_ACCESS_OPTIONS,
  type TeamAccessValue,
  describeRoleSnapshot,
  doorCodeStatus,
  teamAccessTitle,
} from "./teamHelpers";

export function TeamModalShell({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="flex max-h-[100dvh] w-full flex-col bg-[var(--ml-card)] shadow-xl sm:max-h-[90vh] sm:max-w-lg sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--ml-line)] px-4 py-3 sm:px-5">
          <h2 className="text-lg font-semibold text-[var(--ml-ink)]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className={adminUi.btnGhost + " !text-base"}
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {children}
        </div>
        {footer ? (
          <div className="shrink-0 border-t border-[var(--ml-line)] bg-[var(--ml-card)] px-4 py-3 sm:px-5">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function RoleAccessPicker({
  value,
  onChange,
  disabled,
  lockedSuper,
  hideSuper,
  t,
  locale,
}: {
  value: TeamAccessValue;
  onChange: (v: TeamAccessValue) => void;
  disabled?: boolean;
  /** When true, only Super Admin is shown (existing super users). */
  lockedSuper?: boolean;
  /** When true, Super Admin is omitted (edit non-super users — preserve API). */
  hideSuper?: boolean;
  t: (key: AdminMessageKey) => string;
  locale: Locale;
}) {
  const options = lockedSuper
    ? TEAM_ACCESS_OPTIONS.filter((o) => o.value === "super_admin")
    : hideSuper
      ? TEAM_ACCESS_OPTIONS.filter((o) => o.value !== "super_admin")
      : TEAM_ACCESS_OPTIONS;

  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="text-sm font-medium text-[var(--ml-steel)]">
        {t("teamRoleAccess")}
      </legend>
      <div className="space-y-2">
        {options.map((opt) => {
          const selected = value === opt.value;
          return (
            <label
              key={opt.value}
              className={`flex cursor-pointer gap-3 rounded-lg border px-3 py-2.5 transition ${
                selected
                  ? "border-[var(--ml-ink)] bg-[var(--ml-paper)]"
                  : "border-[var(--ml-line)] bg-[var(--ml-card)]"
              } ${disabled ? "opacity-60" : ""}`}
            >
              <input
                type="radio"
                name="team-access-role"
                className="mt-1 h-4 w-4 shrink-0"
                checked={selected}
                onChange={() => onChange(opt.value)}
                disabled={disabled}
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--ml-ink)]">
                  {teamAccessTitle(opt, locale, t)}
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-[var(--ml-steel)]">
                  {t(opt.descKey)}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function BuildingsChecklist({
  buildings,
  selectedIds,
  onChange,
  disabled,
  t,
}: {
  buildings: BuildingAdmin[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  disabled?: boolean;
  t: (key: AdminMessageKey) => string;
}) {
  const allIds = buildings.map((b) => b.id);
  const allSelected =
    allIds.length > 0 && allIds.every((id) => selectedIds.includes(id));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-[var(--ml-steel)]">
          {t("teamPaBuildings")}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className={adminUi.btnGhost}
            disabled={disabled || allSelected || buildings.length === 0}
            onClick={() => onChange(allIds)}
          >
            {t("teamSelectAllBuildings")}
          </button>
          <button
            type="button"
            className={adminUi.btnGhost}
            disabled={disabled || selectedIds.length === 0}
            onClick={() => onChange([])}
          >
            {t("teamClearBuildings")}
          </button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-3">
        {buildings.map((b) => (
          <label
            key={b.id}
            className="flex items-center gap-2 text-sm text-[var(--ml-ink)]"
          >
            <input
              type="checkbox"
              checked={selectedIds.includes(b.id)}
              onChange={() =>
                onChange(
                  selectedIds.includes(b.id)
                    ? selectedIds.filter((id) => id !== b.id)
                    : [...selectedIds, b.id]
                )
              }
              disabled={disabled}
              className="h-4 w-4 rounded border-[var(--ml-line)]"
            />
            {b.name}
          </label>
        ))}
      </div>
    </div>
  );
}


/** #323: extra roles + extra login emails, shown under the main role picker. */
export function ExtraAccessFields({
  mainRole,
  extraRoles,
  onExtraRolesChange,
  loginEmailsText,
  onLoginEmailsTextChange,
  disabled,
  t,
  locale,
}: {
  mainRole: string;
  extraRoles: string[];
  onExtraRolesChange: (roles: string[]) => void;
  loginEmailsText: string;
  onLoginEmailsTextChange: (text: string) => void;
  disabled?: boolean;
  t: (key: AdminMessageKey) => string;
  locale: Locale;
}) {
  const options = EXTRA_ROLE_OPTIONS.filter((r) => r !== mainRole);
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="text-sm text-[var(--ml-steel)]">{t("teamExtraRoles")}</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {options.map((role) => (
            <label key={role} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={extraRoles.includes(role)}
                disabled={disabled}
                onChange={(e) =>
                  onExtraRolesChange(
                    e.target.checked
                      ? [...extraRoles, role]
                      : extraRoles.filter((r) => r !== role)
                  )
                }
              />
              {maintenanceRoleLabel(role, locale)}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-[var(--ml-steel)]">{t("teamExtraRolesHint")}</p>
      </fieldset>
      <label className="block text-sm text-[var(--ml-steel)]">
        {t("teamLoginEmails")}
        <input
          type="text"
          name="team_member_login_emails"
          autoComplete="off"
          value={loginEmailsText}
          onChange={(e) => onLoginEmailsTextChange(e.target.value)}
          className={adminUi.input}
          disabled={disabled}
        />
        <span className="mt-1 block text-xs">{t("teamLoginEmailsHint")}</span>
      </label>
    </div>
  );
}

export type AgentFormState = {
  agency: string;
  phone: string;
  appAccess: boolean;
  expiresOn: string;
  doorCode: string;
};

export const EMPTY_AGENT_FORM: AgentFormState = {
  agency: "",
  phone: "",
  appAccess: true,
  expiresOn: "",
  doorCode: "",
};

export function agentFormFromUser(user: AdminUser): AgentFormState {
  return {
    agency: user.agent_agency ?? "",
    phone: user.agent_phone ?? "",
    appAccess: user.agent_app_access !== false,
    expiresOn: user.agent_access_expires_on ?? "",
    doorCode: user.agent_door_code ?? "",
  };
}

export function agentPayload(form: AgentFormState): AgentProfileInput {
  return {
    agent_agency: form.agency.trim() || null,
    agent_phone: form.phone.trim() || null,
    agent_app_access: form.appAccess,
    agent_access_expires_on: form.expiresOn || null,
    agent_door_code: form.doorCode.trim() || null,
  };
}

/** Rental agent profile: agency, phone, access switch, optional expiry, door code. */
export function AgentFields({
  value,
  onChange,
  user,
  disabled,
  t,
}: {
  value: AgentFormState;
  onChange: (next: AgentFormState) => void;
  /** Existing member (edit): shows the door code renewal status. */
  user?: AdminUser;
  disabled?: boolean;
  t: (key: AdminMessageKey) => string;
}) {
  const set = (patch: Partial<AgentFormState>) => onChange({ ...value, ...patch });
  const status = user ? doorCodeStatus(user) : { kind: "none" as const };
  return (
    <fieldset disabled={disabled} className="space-y-4 rounded-lg border border-[var(--ml-line)] p-3">
      <legend className="px-1 text-sm font-medium text-[var(--ml-steel)]">
        {t("teamAgentProfile")}
      </legend>
      <label className="block text-sm text-[var(--ml-steel)]">
        {t("teamAgentAgency")}
        <input
          type="text"
          required
          autoComplete="off"
          value={value.agency}
          onChange={(e) => set({ agency: e.target.value })}
          className={adminUi.input}
        />
      </label>
      <label className="block text-sm text-[var(--ml-steel)]">
        {t("teamAgentPhone")}
        <input
          type="tel"
          required
          autoComplete="off"
          value={value.phone}
          onChange={(e) => set({ phone: e.target.value })}
          className={adminUi.input}
        />
      </label>
      <label className="flex items-center gap-2 text-sm text-[var(--ml-ink)]">
        <input
          type="checkbox"
          className="h-4 w-4"
          checked={value.appAccess}
          onChange={(e) => set({ appAccess: e.target.checked })}
        />
        {t("teamAgentAppAccess")}
      </label>
      <label className="block text-sm text-[var(--ml-steel)]">
        {t("teamAgentExpiresOn")}
        <input
          type="date"
          value={value.expiresOn}
          onChange={(e) => set({ expiresOn: e.target.value })}
          className={adminUi.input}
        />
        <span className="mt-1 block text-xs">{t("teamAgentExpiresHint")}</span>
      </label>
      <label className="block text-sm text-[var(--ml-steel)]">
        {t("teamAgentDoorCode")}
        <input
          type="text"
          autoComplete="off"
          value={value.doorCode}
          onChange={(e) => set({ doorCode: e.target.value })}
          className={adminUi.input}
        />
        <span className="mt-1 block text-xs">{t("teamAgentDoorCodeHint")}</span>
      </label>
      {status.kind === "expired" ? (
        <p className={adminUi.alertError}>{t("teamAgentDoorCodeExpired")}</p>
      ) : status.kind === "valid" ? (
        <p className="text-xs text-[var(--ml-steel)]">
          {t("teamAgentDoorCodeRenewBy")} {status.renewBy}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Logged role and access changes for one member (super admins only). */
export function RoleChangeHistory({
  userId,
  t,
  locale,
}: {
  userId: number;
  t: (key: AdminMessageKey) => string;
  locale: Locale;
}) {
  const [changes, setChanges] = useState<AdminUserRoleChange[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listAdminUserRoleChanges(userId)
      .then((rows) => {
        if (!cancelled) setChanges(rows);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium text-[var(--ml-steel)]">{t("teamHistoryTitle")}</h3>
      {failed ? (
        <p className="text-xs text-[var(--ml-steel)]">{t("teamHistoryError")}</p>
      ) : changes === null ? (
        <p className="text-xs text-[var(--ml-steel)]">{t("loading")}</p>
      ) : changes.length === 0 ? (
        <p className="text-xs text-[var(--ml-steel)]">{t("teamHistoryEmpty")}</p>
      ) : (
        <ul className="space-y-2">
          {changes.map((c) => (
            <li
              key={c.id}
              className="rounded-md border border-[var(--ml-line)] bg-[var(--ml-paper)] px-3 py-2 text-xs"
            >
              <p className="text-[var(--ml-steel)]">
                {formatAdminDateTime(c.changed_at, locale)} · {c.changed_by_email ?? "—"}
              </p>
              <p className="mt-1 text-[var(--ml-ink)]">
                {describeRoleSnapshot(c.old_value, locale, t)} →{" "}
                {describeRoleSnapshot(c.new_value, locale, t)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
