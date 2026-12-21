import type { AdminMessageKey } from "@/lib/adminI18n";

export function PracticeDataBadge({
  t,
}: {
  t: (key: AdminMessageKey) => string;
}) {
  return (
    <span className="inline-flex rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-900">
      {t("contestPracticeBadge")}
    </span>
  );
}

export function HidePracticeFilter({
  checked,
  onChange,
  t,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  t: (key: AdminMessageKey) => string;
}) {
  return (
    <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-[var(--ml-ink)]">
      <input
        type="checkbox"
        className="h-4 w-4 accent-[var(--ml-ink)]"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {t("contestHidePractice")}
    </label>
  );
}
