"use client";

import { useEffect, useState } from "react";
import {
  AdminUser,
  BuildingAdmin,
  listAdminUsers,
  listBuildingsAdmin,
  updateAdminUser,
} from "@/lib/adminApi";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { useAdminLocaleContext } from "../AdminLocaleContext";
import { AddTeamMemberModal } from "./AddTeamMemberModal";
import { DeactivateConfirmDialog } from "./DeactivateConfirmDialog";
import { DeleteConfirmDialog } from "./DeleteConfirmDialog";
import { EditTeamMemberModal } from "./EditTeamMemberModal";
import { TeamDirectory } from "./TeamDirectory";

export default function TeamPage() {
  const { t, locale } = useAdminLocaleContext();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [buildings, setBuildings] = useState<BuildingAdmin[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [deactivateUser, setDeactivateUser] = useState<AdminUser | null>(null);
  const [deleteUser, setDeleteUser] = useState<AdminUser | null>(null);

  const load = async () => {
    const [u, b] = await Promise.all([listAdminUsers(), listBuildingsAdmin()]);
    setUsers(u);
    setBuildings(b);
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

      <TeamDirectory
        users={users}
        buildings={buildings}
        t={t}
        locale={locale}
        onEdit={setEditUser}
        onDeactivate={setDeactivateUser}
        onReactivate={(user) => void reactivate(user)}
        onDelete={setDeleteUser}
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
