"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminUser, adminMe, parkingMenuAccess } from "@/lib/adminApi";
import { clearAdminToken, isAdminLoggedIn } from "@/lib/adminAuth";
import { adminLoginHref } from "@/lib/adminLoginRedirect";
import {
  canAccessApplications,
  canAccessParking,
  canAccessBuildings,
  canAccessFireSafety,
  canAccessMaintenance,
  canAccessRenewalVisits,
  canAccessScheduling,
  canAccessStaffBuildings,
  canAccessTenantDirectory,
  isApplicationsPlusMaintenanceNav,
  isMaintenanceOnlyUser,
  isOfficeParkingRole,
  isRentalAgent,
  isRenewalVisitsPath,
  isSchedulingPath,
  maintenanceRoleLabel,
} from "@/lib/maintenanceAdmin";
import { canApproveUnitMedia, listPendingUnitMedia } from "@/lib/unitMediaAdmin";
import { useAdminLocaleContext } from "./AdminLocaleContext";
import LocaleToggle from "@/components/LocaleToggle";
import NotificationBell from "./NotificationBell";

const SIDEBAR_COLLAPSED_KEY = "admin-sidebar-collapsed";
const FIRE_SAFETY_HREF = "/admin/buildings/fire-safety";

function roleLabel(user: AdminUser, locale: "fr" | "en"): string {
  if (user.is_super_admin) {
    return locale === "fr" ? "Superadministrateur" : "Super admin";
  }
  if (user.maintenance_role) {
    return maintenanceRoleLabel(user.maintenance_role, locale);
  }
  return locale === "fr" ? "Administrateur" : "Administrator";
}

function navShortLabel(label: string): string {
  return label.charAt(0).toUpperCase();
}

let cachedAdminUser: AdminUser | null = null;

export function clearCachedAdminUser(): void {
  cachedAdminUser = null;
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, setLocale, locale } = useAdminLocaleContext();
  const [user, setUser] = useState<AdminUser | null>(cachedAdminUser);
  const [loading, setLoading] = useState(!cachedAdminUser);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pendingPhotoCount, setPendingPhotoCount] = useState(0);
  const [parkingMenuVisible, setParkingMenuVisible] = useState<boolean | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setSidebarCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1");
    }
  }, []);

  useEffect(() => {
    if (!isAdminLoggedIn()) {
      const returnPath =
        typeof window !== "undefined"
          ? window.location.pathname + window.location.search
          : pathname;
      router.replace(adminLoginHref(returnPath));
      return;
    }

    let cancelled = false;

    if (cachedAdminUser) {
      setUser(cachedAdminUser);
      setLoading(false);
      adminMe()
        .then((me) => {
          if (cancelled) return;
          cachedAdminUser = me;
          setUser(me);
        })
        .catch(() => {
          if (!cancelled) {
            clearCachedAdminUser();
            const returnPath =
              typeof window !== "undefined"
                ? window.location.pathname + window.location.search
                : pathname;
            router.replace(adminLoginHref(returnPath));
          }
        });
      return () => {
        cancelled = true;
      };
    }

    adminMe()
      .then((me) => {
        if (cancelled) return;
        cachedAdminUser = me;
        setUser(me);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          const returnPath =
            typeof window !== "undefined"
              ? window.location.pathname + window.location.search
              : pathname;
          router.replace(adminLoginHref(returnPath));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [router, pathname]);

  useEffect(() => {
    if (
      user?.must_change_password &&
      !pathname.startsWith("/admin/account")
    ) {
      router.replace("/admin/account?required=1");
    }
  }, [user, pathname, router]);

  useEffect(() => {
    if (!user) return;
    if (isMaintenanceOnlyUser(user)) {
      const agent = isRentalAgent(user);
      const allowed =
        (agent && pathname.startsWith("/admin/listings")) ||
        (!agent && pathname.startsWith("/admin/maintenance")) ||
        (pathname.startsWith("/admin/my-buildings") && canAccessStaffBuildings(user)) ||
        (pathname.startsWith("/admin/tenants") && canAccessTenantDirectory(user)) ||
        (pathname.startsWith(FIRE_SAFETY_HREF) && canAccessFireSafety(user)) ||
        (isSchedulingPath(pathname) && canAccessScheduling(user)) ||
        (pathname === "/admin/renewals" && canAccessScheduling(user)) ||
        ((pathname.startsWith("/admin/renewals/availability") ||
          pathname.startsWith("/admin/renewals/hours")) &&
          canAccessScheduling(user)) ||
        pathname.startsWith("/admin/notifications") ||
        pathname.startsWith("/admin/account") ||
        pathname.startsWith("/admin/login");
      if (!allowed) {
        router.replace(agent ? "/admin/listings" : "/admin/maintenance");
      }
      return;
    }
    if (
      pathname.startsWith("/admin/parking") &&
      parkingMenuVisible === null &&
      !isOfficeParkingRole(user)
    ) {
      return;
    }
    if (isApplicationsPlusMaintenanceNav(user)) {
      const allowed =
        pathname.startsWith("/admin/dashboard") ||
        pathname.startsWith("/admin/applications") ||
        (pathname.startsWith("/admin/parking") &&
          canAccessParking(user, parkingMenuVisible)) ||
        pathname.startsWith("/admin/maintenance") ||
        (pathname.startsWith(FIRE_SAFETY_HREF) && canAccessFireSafety(user)) ||
        (pathname.startsWith("/admin/buildings") &&
          !pathname.startsWith(FIRE_SAFETY_HREF) &&
          canAccessBuildings(user)) ||
        (pathname.startsWith("/admin/my-buildings") && canAccessStaffBuildings(user)) ||
        pathname.startsWith("/admin/unit-media") ||
        pathname.startsWith("/admin/notifications") ||
        pathname.startsWith("/admin/account") ||
        pathname.startsWith("/admin/login") ||
        (canAccessScheduling(user) && isSchedulingPath(pathname)) ||
        (canAccessScheduling(user) && pathname === "/admin/renewals") ||
        (canAccessRenewalVisits(user) && isRenewalVisitsPath(pathname));
      if (!allowed) {
        router.replace("/admin/dashboard");
      }
    }
  }, [user, pathname, router, parkingMenuVisible]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!user) {
      setParkingMenuVisible(null);
      return;
    }
    if (isOfficeParkingRole(user)) {
      setParkingMenuVisible(true);
      return;
    }
    if (!canAccessApplications(user)) {
      setParkingMenuVisible(false);
      return;
    }
    let cancelled = false;
    parkingMenuAccess()
      .then((data) => {
        if (!cancelled) setParkingMenuVisible(Boolean(data.visible));
      })
      .catch(() => {
        if (!cancelled) setParkingMenuVisible(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user || !canApproveUnitMedia(user)) {
      setPendingPhotoCount(0);
      return;
    }
    let cancelled = false;
    listPendingUnitMedia()
      .then((rows) => {
        if (!cancelled) setPendingPhotoCount(rows.length);
      })
      .catch(() => {
        if (!cancelled) setPendingPhotoCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [user, pathname]);

  const logout = () => {
    clearCachedAdminUser();
    clearAdminToken();
    router.replace("/admin/login");
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((value) => {
      const next = !value;
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      return next;
    });
  };

  if (loading) {
    return (
      <div className="admin-app flex min-h-screen items-center justify-center bg-[var(--ml-paper)] text-sm text-[var(--ml-steel)]">
        {t("loading")}
      </div>
    );
  }

  const passwordChangeRequired = user?.must_change_password ?? false;

  const maintenanceOnly = isMaintenanceOnlyUser(user);
  const appsPlusMaintenance = isApplicationsPlusMaintenanceNav(user);

  const fullNav: {
    href: string;
    label: string;
    external?: boolean;
    /** Indented sub-entry under the item above (e.g. Buildings › Fire safety). */
    sub?: boolean;
  }[] = maintenanceOnly
    ? [
        ...(isRentalAgent(user)
          ? [{ href: "/admin/listings", label: locale === "fr" ? "Annonces" : "Listings" }]
          : []),
        ...(canAccessMaintenance(user)
          ? [{ href: "/admin/maintenance", label: t("navMaintenance") }]
          : []),
        ...(canAccessScheduling(user)
          ? [
              { href: "/admin/scheduling", label: t("navVisits") },
              { href: "/admin/renewals", label: locale === "fr" ? "Renouvellements" : "Lease renewals" },
            ]
          : []),
        ...(canAccessStaffBuildings(user)
          ? [{ href: "/admin/my-buildings", label: t("navMyBuildings") }]
          : []),
        ...(canAccessTenantDirectory(user)
          ? [{ href: "/admin/tenants", label: t("navTenants") }]
          : []),
        ...(canAccessFireSafety(user)
          ? [{ href: FIRE_SAFETY_HREF, label: t("navFireSafety") }]
          : []),
        ...(canApproveUnitMedia(user)
          ? [{
              href: "/admin/unit-media",
              label:
                (locale === "fr" ? "Photos à approuver" : "Photo approvals") +
                (pendingPhotoCount > 0 ? ` (${pendingPhotoCount})` : ""),
            }]
          : []),
        { href: "/admin/account", label: t("navAccount") },
      ]
    : appsPlusMaintenance
      ? [
          { href: "/admin/dashboard", label: t("navDashboard") },
          ...(canAccessApplications(user)
            ? [{ href: "/admin/applications", label: t("navApplications") }]
            : []),
          ...(canAccessParking(user, parkingMenuVisible)
            ? [{ href: "/admin/parking", label: t("navParking") }]
            : []),
          ...(canAccessStaffBuildings(user)
            ? [{ href: "/admin/my-buildings", label: t("navMyBuildings") }]
            : []),
          ...(canAccessBuildings(user)
            ? [{ href: "/admin/buildings", label: t("navBuildings") }]
            : []),
          ...(canAccessBuildings(user) && canAccessFireSafety(user)
            ? [{ href: FIRE_SAFETY_HREF, label: t("navFireSafety"), sub: true }]
            : []),
          ...(canAccessMaintenance(user)
            ? [{ href: "/admin/maintenance", label: t("navMaintenance") }]
            : []),
          ...(canAccessScheduling(user)
            ? [
                { href: "/admin/scheduling", label: t("navVisits") },
                { href: "/admin/renewals", label: locale === "fr" ? "Renouvellements" : "Lease renewals" },
              ]
            : []),
          ...(canAccessTenantDirectory(user)
            ? [{ href: "/admin/tenants", label: t("navTenants") }]
            : []),
          ...(!canAccessBuildings(user) && canAccessFireSafety(user)
            ? [{ href: FIRE_SAFETY_HREF, label: t("navFireSafety") }]
            : []),
          ...(canApproveUnitMedia(user)
            ? [{
                href: "/admin/unit-media",
                label:
                  (locale === "fr" ? "Photos à approuver" : "Photo approvals") +
                  (pendingPhotoCount > 0 ? ` (${pendingPhotoCount})` : ""),
              }]
            : []),
          { href: "/admin/account", label: t("navAccount") },
        ]
      : [
          { href: "/admin/dashboard", label: t("navDashboard") },
          ...(canAccessApplications(user)
            ? [{ href: "/admin/applications", label: t("navApplications") }]
            : []),
          ...(canAccessParking(user, parkingMenuVisible)
            ? [{ href: "/admin/parking", label: t("navParking") }]
            : []),
          ...(canAccessStaffBuildings(user)
            ? [{ href: "/admin/my-buildings", label: t("navMyBuildings") }]
            : []),
          { href: "/admin/buildings", label: t("navBuildings") },
          ...(canAccessFireSafety(user)
            ? [{ href: FIRE_SAFETY_HREF, label: t("navFireSafety"), sub: true }]
            : []),
          { href: "/admin/listings", label: t("navListingQr") },
          ...(canApproveUnitMedia(user)
            ? [{
                href: "/admin/unit-media",
                label:
                  (locale === "fr" ? "Photos à approuver" : "Photo approvals") +
                  (pendingPhotoCount > 0 ? ` (${pendingPhotoCount})` : ""),
              }]
            : []),
          ...(canAccessMaintenance(user)
            ? [{ href: "/admin/maintenance", label: t("navMaintenance") }]
            : []),
          ...(user?.is_super_admin
            ? [{ href: "/admin/staff-bills", label: t("navStaffBills") }]
            : []),
          ...(canAccessTenantDirectory(user)
            ? [{ href: "/admin/tenants", label: t("navTenants") }]
            : []),
          ...(canAccessScheduling(user)
            ? [{ href: "/admin/scheduling", label: t("navVisits") }]
            : []),
          ...(canAccessScheduling(user) && !user?.is_super_admin
            ? [{ href: "/admin/renewals", label: locale === "fr" ? "Renouvellements" : "Lease renewals" }]
            : []),
          ...(user?.is_super_admin
            ? [
                { href: "/admin/team", label: t("navTeam") },
                { href: "/admin/renewals", label: "Lease renewals" },
                { href: "/admin/insights", label: t("navRentalInsights") },
              ]
            : []),
          { href: "/admin/account", label: t("navAccount") },
        ];

  const nav = passwordChangeRequired
    ? [{ href: "/admin/account", label: t("navAccount") }]
    : fullNav;

  const showCollapsed = sidebarCollapsed && !mobileOpen;

  const navLinkClass = (href: string, external?: boolean, sub?: boolean) => {
    // A deeper nav entry (Buildings › Fire safety) wins over its parent.
    const matches =
      href === "/admin/renewals"
        ? pathname === "/admin/renewals"
        : href === "/admin/scheduling"
          ? isSchedulingPath(pathname)
          : pathname.startsWith(href);
    const active =
      !external &&
      matches &&
      !nav.some(
        (other) =>
          other.href !== href &&
          other.href.startsWith(href) &&
          pathname.startsWith(other.href)
      );
    return [
      "rounded-lg text-sm transition-colors",
      showCollapsed
        ? "flex h-10 w-10 items-center justify-center"
        : sub
          ? "ml-4 border-l border-[#3A4C5E] px-3 py-2"
          : "px-3 py-2.5",
      active
        ? "bg-[#243444] font-semibold text-white"
        : "text-[#C5CDD6] hover:bg-[#243444]/80 hover:text-white",
    ].join(" ");
  };

  const sidebar = (
    <>
      <div className={`flex items-start justify-between gap-3 ${showCollapsed ? "justify-center" : ""}`}>
        <div className={showCollapsed ? "text-center" : ""}>
          <p className="font-[family-name:var(--font-admin-display)] text-xl font-extrabold tracking-[0.02em] text-white">
            {showCollapsed ? "ML" : t("brand")}
          </p>
          {!showCollapsed ? (
            <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[#9AA7B3]">
              {t("slogan")}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className="rounded-md p-1 text-[#9AA7B3] hover:text-white md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        >
          ✕
        </button>
      </div>

      {user && !showCollapsed ? (
        <div className="mt-5 rounded-lg border border-[#3A4C5E] bg-[#243444] px-3 py-2.5">
          <p className="truncate text-xs text-[#9AA7B3]">{user.email}</p>
          <p className="mt-0.5 text-sm font-medium text-white">{roleLabel(user, locale)}</p>
        </div>
      ) : null}

      <nav className={`mt-6 flex flex-1 flex-col gap-1 ${showCollapsed ? "items-center" : ""}`}>
        {nav.map((item) =>
          item.external ? (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              title={showCollapsed ? item.label : undefined}
              className={navLinkClass(item.href, true)}
            >
              {showCollapsed ? navShortLabel(item.label) : item.label}
            </a>
          ) : (
            <Link
              key={item.href}
              href={item.href}
              title={showCollapsed ? item.label : undefined}
              className={navLinkClass(item.href, false, "sub" in item ? item.sub : false)}
            >
              {showCollapsed ? navShortLabel(item.label) : item.label}
            </Link>
          )
        )}
      </nav>

      {!mobileOpen ? (
        <button
          type="button"
          onClick={toggleSidebar}
          className="admin-sidebar-toggle"
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {sidebarCollapsed ? "→" : "← Réduire"}
        </button>
      ) : null}
    </>
  );

  return (
    <div className="admin-app flex h-dvh overflow-hidden bg-[var(--ml-paper)] text-[var(--ml-ink)] print:h-auto print:overflow-visible">
      <aside
        className={`hidden h-full shrink-0 flex-col overflow-y-auto bg-[var(--ml-ink)] p-4 transition-[width] duration-200 print:hidden md:flex ${
          sidebarCollapsed ? "w-[72px]" : "w-[220px]"
        }`}
      >
        {sidebar}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[240px] flex-col overflow-y-auto bg-[var(--ml-ink)] p-4 shadow-xl">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden">
        <header className="relative z-30 flex shrink-0 items-center gap-1.5 border-b border-[var(--ml-line)] bg-[var(--ml-card)] px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3 print:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="shrink-0 rounded-md border border-[var(--ml-line)] px-2.5 py-1.5 text-sm text-[var(--ml-ink)] md:hidden"
            aria-label="Open menu"
          >
            Menu
          </button>
          <div className="min-w-0 flex-1 md:hidden">
            <p className="truncate font-[family-name:var(--font-admin-display)] text-sm font-extrabold tracking-wide">
              {t("brand")}
            </p>
          </div>
          <div className="hidden min-w-0 flex-1 md:block" />
          <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
            <NotificationBell />
            <span className="md:hidden">
              <LocaleToggle locale={locale} onChange={setLocale} compact />
            </span>
            <span className="hidden md:inline-flex">
              <LocaleToggle locale={locale} onChange={setLocale} />
            </span>
            <button
              type="button"
              onClick={logout}
              className="shrink-0 rounded-md border border-[var(--ml-line)] px-2 py-1.5 text-xs text-[var(--ml-ink)] sm:px-2.5"
            >
              {t("logout")}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-6 sm:px-5 sm:py-8 print:overflow-visible">
          {children}
        </main>
      </div>
    </div>
  );
}
