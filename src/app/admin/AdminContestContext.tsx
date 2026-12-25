"use client";

import { createContext, useContext } from "react";

type AdminContestContextValue = {
  surfacesVisible: boolean;
};

const AdminContestContext = createContext<AdminContestContextValue>({
  surfacesVisible: true,
});

export function AdminContestProvider({
  surfacesVisible,
  children,
}: {
  surfacesVisible: boolean;
  children: React.ReactNode;
}) {
  return (
    <AdminContestContext.Provider value={{ surfacesVisible }}>
      {children}
    </AdminContestContext.Provider>
  );
}

export function useAdminContestUi(): AdminContestContextValue {
  return useContext(AdminContestContext);
}
