"use client";

import type { ReactNode } from "react";
import type { BuildingAdmin } from "@/lib/adminApi";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { adminUi } from "@/lib/adminUi";
import type { Locale } from "@/lib/i18n";
import { maintenanceRoleLabel } from "@/lib/maintenanceAdmin";
import {
  EXTRA_ROLE_OPTIONS,
  TEAM_ACCESS_OPTIONS,
  type TeamAccessValue,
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
