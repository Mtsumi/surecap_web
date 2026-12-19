"use client";

import { useEffect, useState } from "react";
import {
  AdminUser,
  BuildingAdmin,
  adminMe,
  listAdminUsers,
  listBuildingsAdmin,
  updateAdminUser,
} from "@/lib/adminApi";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import {
  getRenewalMobileSettings,
  listRenewalVisitSettings,
  patchRenewalMobileSettings,
  patchRenewalVisitSetting,
  type RenewalMobileSettingKey,
  type RenewalMobileSettings,
} from "@/lib/renewalPilotApi";
import { useAdminLocaleContext } from "../AdminLocaleContext";
import { AddTeamMemberModal } from "./AddTeamMemberModal";
import { DeactivateConfirmDialog } from "./DeactivateConfirmDialog";
import { DeleteConfirmDialog } from "./DeleteConfirmDialog";
import { EditTeamMemberModal } from "./EditTeamMemberModal";
import { MobileRenewalSettingsCard } from "./MobileRenewalSettingsCard";
import { TeamDirectory } from "./TeamDirectory";

export default function TeamPage() {
  const { t, locale } = useAdminLocaleContext();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [buildings, setBuildings] = useState<BuildingAdmin[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [deactivateUser, setDeactivateUser] = useState<AdminUser | null>(null);
  const [deleteUser, setDeleteUser] = useState<AdminUser | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [visitSettings, setVisitSettings] = useState<Record<number, boolean> | null>(
    null
  );
  const [visitSettingsError, setVisitSettingsError] = useState<string | null>(null);
  const [visitSavingId, setVisitSavingId] = useState<number | null>(null);
  const [visitErrors, setVisitErrors] = useState<Record<number, string>>({});
  const [mobileSettings, setMobileSettings] = useState<RenewalMobileSettings | null>(
    null
  );
  const [mobileSavingKey, setMobileSavingKey] =
    useState<RenewalMobileSettingKey | null>(null);
  const [mobileSavedKey, setMobileSavedKey] =
    useState<RenewalMobileSettingKey | null>(null);
  const [mobileError, setMobileError] = useState<string | null>(null);

  const load = async () => {
    const [u, b, me] = await Promise.all([
      listAdminUsers(),
      listBuildingsAdmin(),
      adminMe(),
    ]);
    setUsers(u);
    setBuildings(b);
    setIsSuperAdmin(me.is_super_admin);
    setCurrentUserId(me.id);
    try {
      const rows = await listRenewalVisitSettings();
      const next: Record<number, boolean> = {};
      for (const row of rows) next[row.admin_user_id] = row.renewals_visits_enabled;
      setVisitSettings(next);
      setVisitSettingsError(null);
    } catch (e) {
      setVisitSettings(null);
      setVisitSettingsError(
        formatAdminFetchError(e, locale, t("teamRenewalSettingsError"))
      );
    }
    if (me.is_super_admin) {
      try {
        setMobileSettings(await getRenewalMobileSettings());
        setMobileError(null);
      } catch (e) {
        setMobileSettings(null);
        setMobileError(
          formatAdminFetchError(e, locale, t("teamRenewalSettingsError"))
        );
      }
    } else {
      setMobileSettings(null);
    }
  };

  useEffect(() => {
    load().catch((e) => setError(formatAdminFetchError(e, locale, t("teamError"))));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount
  }, []);

  const refresh = async () => {
    try {
      await load();
      setError(null);
    } catch (e) {
      setError(formatAdminFetchError(e, locale, t("teamError")));
    }
  };

  const reactivate = async (user: AdminUser) => {
    try {
      await updateAdminUser(user.id, { active: true });
      await refresh();
    } catch (e) {
      setError(formatAdminFetchError(e, locale, t("teamError")));
    }
  };

  const onVisitToggle = async (user: AdminUser, next: boolean) => {
    const previous = visitSettings?.[user.id] ?? false;
    setVisitSettings((current) =>
      current ? { ...current, [user.id]: next } : current
    );
    setVisitSavingId(user.id);
    setVisitErrors((current) => {
      const copy = { ...current };
      delete copy[user.id];
      return copy;
    });
    try {
      const saved = await patchRenewalVisitSetting(user.id, next);
      setVisitSettings((current) =>
        current
          ? { ...current, [saved.admin_user_id]: saved.renewals_visits_enabled }
          : current
      );
    } catch (e) {
      setVisitSettings((current) =>
        current ? { ...current, [user.id]: previous } : current
      );
      setVisitErrors((current) => ({
        ...current,
        [user.id]: formatAdminFetchError(e, locale, t("teamRenewalVisitsError")),
      }));
    } finally {
      setVisitSavingId(null);
    }
  };

  const onMobileChange = async (key: RenewalMobileSettingKey, next: boolean) => {
    if (!mobileSettings) return;
    const previous = mobileSettings[key];
    setMobileSettings({ ...mobileSettings, [key]: next });
    setMobileSavingKey(key);
    setMobileSavedKey(null);
    setMobileError(null);
    try {
      const saved = await patchRenewalMobileSettings({ [key]: next });
      setMobileSettings(saved);
      setMobileSavedKey(key);
    } catch (e) {
      setMobileSettings((current) =>
        current ? { ...current, [key]: previous } : current
      );
      setMobileError(formatAdminFetchError(e, locale, t("teamMobileSaveError")));
    } finally {
      setMobileSavingKey(null);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className={adminUi.pageTitle}>{t("teamTitle")}</h1>
          <p className={adminUi.pageSubtitle}>{t("teamSubtitleRoles")}</p>
        </div>
        <button
          type="button"
          className={adminUi.btnPrimary + " w-full shrink-0 sm:w-auto"}
          onClick={() => setAddOpen(true)}
        >
          {t("teamAddCta")}
        </button>
      </div>

      {error ? <p className={`${adminUi.alertError} mt-4`}>{error}</p> : null}
      {visitSettingsError ? (
        <p className={`${adminUi.alertError} mt-4`}>{visitSettingsError}</p>
      ) : null}

      {isSuperAdmin && mobileSettings ? (
        <MobileRenewalSettingsCard
          settings={mobileSettings}
          savingKey={mobileSavingKey}
          savedKey={mobileSavedKey}
          error={mobileError}
          t={t}
          onChange={(key, next) => void onMobileChange(key, next)}
        />
      ) : null}
      {isSuperAdmin && !mobileSettings && mobileError ? (
        <p className={`${adminUi.alertError} mt-4`}>{mobileError}</p>
      ) : null}

      <TeamDirectory
        users={users}
        buildings={buildings}
        t={t}
        locale={locale}
        onEdit={setEditUser}
        onDeactivate={setDeactivateUser}
        onReactivate={(user) => void reactivate(user)}
        onDelete={setDeleteUser}
        visitSettings={visitSettings}
        visitSavingId={visitSavingId}
        visitErrors={visitErrors}
        onVisitToggle={(user, next) => void onVisitToggle(user, next)}
      />

      {addOpen ? (
        <AddTeamMemberModal
          buildings={buildings}
          t={t}
          locale={locale}
          onClose={() => setAddOpen(false)}
          onCreated={refresh}
        />
      ) : null}

      {editUser ? (
        <EditTeamMemberModal
          user={editUser}
          currentUserId={currentUserId}
          buildings={buildings}
          t={t}
          locale={locale}
          onClose={() => setEditUser(null)}
          onSaved={refresh}
        />
      ) : null}

      {deactivateUser ? (
        <DeactivateConfirmDialog
          user={deactivateUser}
          t={t}
          locale={locale}
          onClose={() => setDeactivateUser(null)}
          onDeactivated={refresh}
        />
      ) : null}

      {deleteUser ? (
        <DeleteConfirmDialog
          user={deleteUser}
          t={t}
          locale={locale}
          onClose={() => setDeleteUser(null)}
          onDeleted={refresh}
        />
      ) : null}
    </>
  );
}
