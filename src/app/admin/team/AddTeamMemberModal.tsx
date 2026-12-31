"use client";

import { FormEvent, useState } from "react";
import { BuildingAdmin, createAdminUser } from "@/lib/adminApi";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import type { Locale } from "@/lib/i18n";
import {
  AgentFields,
  agentPayload,
  BuildingsChecklist,
  EMPTY_AGENT_FORM,
  ExtraAccessFields,
  RoleAccessPicker,
  TeamModalShell,
  type AgentFormState,
} from "./TeamShared";
import {
  accessNeedsBuildings,
  accessToApiFields,
  generateTempPassword,
  type TeamAccessValue, accessAllowsExtraRoles, parseLoginEmails } from "./teamHelpers";

export function AddTeamMemberModal({
  buildings,
  t,
  locale,
  onClose,
  onCreated,
}: {
  buildings: BuildingAdmin[];
  t: (key: AdminMessageKey) => string;
  locale: Locale;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [access, setAccess] = useState<TeamAccessValue>("apps_only");
  const [buildingIds, setBuildingIds] = useState<number[]>([]);
  const [extraRoles, setExtraRoles] = useState<string[]>([]);
  const [loginEmailsText, setLoginEmailsText] = useState("");
  const [agent, setAgent] = useState<AgentFormState>(EMPTY_AGENT_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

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
      const loginEmails = parseLoginEmails(loginEmailsText);
      if (accessNeedsBuildings(access, effectiveExtras) && buildingIds.length === 0) {
        setError(t("teamBuildingsRequired"));
        setBusy(false);
        return;
      }
      await createAdminUser({
        email: email.trim(),
        password,
        display_name: displayName.trim() || null,
        is_super_admin: fields.is_super_admin,
        maintenance_role: fields.maintenance_role,
        janitor_building_ids: accessNeedsBuildings(access, effectiveExtras)
          ? buildingIds
          : null,
        extra_maintenance_roles: effectiveExtras.length ? effectiveExtras : null,
        login_emails: loginEmails.length ? loginEmails : null,
        ...(access === "rental_agent" ? agentPayload(agent) : {}),
      });
      setSuccess({ email: email.trim(), password });
      try {
        await onCreated();
      } catch {
        // Account + welcome email already succeeded; list refresh is best-effort.
      }
    } catch (err) {
      setError(formatAdminFetchError(err, locale, t("teamError")));
    } finally {
      setBusy(false);
    }
  };

  const copyLogin = async () => {
    if (!success) return;
    const text = `${success.email}\n${success.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard failures
    }
  };

  if (success) {
    return (
      <TeamModalShell
        title={t("teamCreated")}
        onClose={onClose}
        footer={
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              className={adminUi.btnSecondary}
              onClick={() => void copyLogin()}
            >
              {copied ? t("teamCopied") : t("teamCopyLogin")}
            </button>
            <button type="button" className={adminUi.btnPrimary} onClick={onClose}>
              {t("teamClose")}
            </button>
          </div>
        }
      >
        <p className={`${adminUi.alertSuccess}`}>{t("teamCreatedDetail")}</p>
        <dl className="mt-4 space-y-2 text-sm">
          <div>
            <dt className="text-[var(--ml-steel)]">{t("teamEmail")}</dt>
            <dd className="break-all font-medium text-[var(--ml-ink)]">
              {success.email}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--ml-steel)]">{t("teamTempPassword")}</dt>
            <dd className="font-mono font-medium text-[var(--ml-ink)]">
              {success.password}
            </dd>
          </div>
        </dl>
      </TeamModalShell>
    );
  }

  return (
    <TeamModalShell
      title={t("teamAddTitle")}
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
            form="add-team-member-form"
            className={adminUi.btnPrimary}
            disabled={busy}
          >
            {busy ? t("loading") : t("teamCreateSubmit")}
          </button>
        </div>
      }
    >
      {error ? <p className={`${adminUi.alertError} mb-4`}>{error}</p> : null}
      <form
        id="add-team-member-form"
        onSubmit={(e) => void onSubmit(e)}
        className="space-y-4"
        autoComplete="off"
      >
        {/* Decoy fields to reduce browser autofill into real inputs */}
        <input
          type="text"
          name="username"
          autoComplete="username"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
        />
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
        />

        <label className="block text-sm text-[var(--ml-steel)]">
          {t("teamDisplayName")}
          <input
            type="text"
            name="team_member_display_name"
            autoComplete="off"
            placeholder={t("teamDisplayNamePlaceholder")}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className={adminUi.input}
            disabled={busy}
          />
        </label>

        <label className="block text-sm text-[var(--ml-steel)]">
          {t("teamEmail")}
          <input
            type="email"
            name="team_member_email"
            autoComplete="off"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={adminUi.input}
            disabled={busy}
          />
        </label>

        <div>
          <label className="block text-sm text-[var(--ml-steel)]">
            {t("teamTempPassword")}
            <div className="mt-1 flex flex-col gap-2 sm:flex-row">
              <input
                type={showPassword ? "text" : "password"}
                name="team_member_temp_password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={adminUi.input + " min-w-0 flex-1"}
                disabled={busy}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  className={adminUi.btnSecondary + " flex-1 sm:flex-none"}
                  disabled={busy}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? t("teamHidePassword") : t("teamShowPassword")}
                </button>
                <button
                  type="button"
                  className={adminUi.btnSecondary + " flex-1 sm:flex-none"}
                  disabled={busy}
                  onClick={() => {
                    setPassword(generateTempPassword());
                    setShowPassword(true);
                  }}
                >
                  {t("teamGeneratePassword")}
                </button>
              </div>
            </div>
          </label>
          <p className="mt-1 text-xs text-[var(--ml-steel)]">
            {t("teamTempPasswordHint")}
          </p>
        </div>

        <RoleAccessPicker
          value={access}
          onChange={(v) => {
            setAccess(v);
            if (!accessNeedsBuildings(v, extraRoles)) setBuildingIds([]);
          }}
          disabled={busy}
          t={t}
          locale={locale}
        />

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

        {access === "rental_agent" ? (
          <AgentFields value={agent} onChange={setAgent} disabled={busy} t={t} />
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
    </TeamModalShell>
  );
}
