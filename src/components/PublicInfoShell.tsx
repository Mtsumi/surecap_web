"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import LocaleToggle from "@/components/LocaleToggle";
import type { Locale } from "@/lib/i18n";

export default function PublicInfoShell({
  locale,
  onLocaleChange,
  title,
  intro,
  children,
  relatedHref,
  relatedLabel,
}: {
  locale: Locale;
  onLocaleChange: (next: Locale) => void;
  title: string;
  intro: string;
  children: ReactNode;
  relatedHref: string;
  relatedLabel: string;
}) {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-5 pb-12 pt-0">
      <header className="sticky top-0 z-20 -mx-5 mb-8 border-b border-[#e7e0d5] bg-[#f4f1ec]/95 px-5 py-4 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#78716c]">
              Montreal Living
            </p>
            <h1 className="mt-2 text-2xl font-semibold leading-tight text-[#292524]">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#57534e]">{intro}</p>
          </div>
          <LocaleToggle locale={locale} onChange={onLocaleChange} />
        </div>
      </header>

      <article className="rounded-xl border border-[#e7e0d5] bg-[#fffef9] px-5 py-6 text-[0.95rem] leading-relaxed text-[#44403c]">
        {children}
      </article>

      <p className="mt-6 text-sm">
        <Link
          href={relatedHref}
          className="font-medium text-[#3d5a45] underline-offset-2 hover:underline"
        >
          {relatedLabel}
        </Link>
      </p>
    </main>
  );
}

export function PublicInfoSection({
  heading,
  children,
}: {
  heading: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-8 first:mt-0">
      <h2 className="text-base font-semibold text-[#1c1917]">{heading}</h2>
      <div className="mt-2 space-y-3">{children}</div>
    </section>
  );
}
