"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminUi } from "@/lib/adminUi";

const TABS = [
  { href: "/admin/renewals/availability", label: "Hours" },
  { href: "/admin/renewals/invites", label: "Invites" },
] as const;

export function VisitAdminTabs() {
  const pathname = usePathname();
  return (
    <nav className="mb-6 flex flex-wrap gap-2" aria-label="Visit pages">
      {TABS.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={active ? adminUi.chipActive : adminUi.chip}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
