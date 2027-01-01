"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminUi } from "@/lib/adminUi";
import { useAdminLocaleContext } from "../AdminLocaleContext";

const TABS = [
  { href: "/admin/scheduling", en: "Scheduling", fr: "Planification" },
  { href: "/admin/renewals/invites", en: "Invites", fr: "Invitations" },
] as const;

export function VisitAdminTabs() {
  const pathname = usePathname();
  const { locale } = useAdminLocaleContext();
  return (
    <nav className="mb-6 flex flex-wrap gap-2" aria-label="Renewal visit pages">
      {TABS.map((tab) => {
        const active =
          tab.href === "/admin/renewals/invites"
            ? pathname.startsWith(tab.href)
            : pathname.startsWith("/admin/scheduling");
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={active ? adminUi.chipActive : adminUi.chip}
          >
            {locale === "fr" ? tab.fr : tab.en}
          </Link>
        );
      })}
    </nav>
  );
}
