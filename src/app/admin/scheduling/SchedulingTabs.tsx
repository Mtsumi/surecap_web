"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminUi } from "@/lib/adminUi";
import { useAdminLocaleContext } from "../AdminLocaleContext";

const TABS = [
  { href: "/admin/scheduling", en: "Calendar", fr: "Calendrier" },
  { href: "/admin/scheduling/availability", en: "My availability", fr: "Mes disponibilités" },
  { href: "/admin/scheduling/hours", en: "Usual hours", fr: "Heures habituelles" },
] as const;

export function SchedulingTabs() {
  const pathname = usePathname();
  const { locale } = useAdminLocaleContext();
  return (
    <nav className="mb-6 flex flex-wrap gap-2" aria-label="Scheduling pages">
      {TABS.map((tab) => {
        const active =
          tab.href === "/admin/scheduling"
            ? pathname === tab.href
            : pathname.startsWith(tab.href);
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
