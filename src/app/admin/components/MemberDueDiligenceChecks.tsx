"use client";

import { adminUi } from "@/lib/adminUi";
import { useAdminCopy } from "@/app/admin/AdminLocaleContext";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { SOQUIJ_SEARCH_URL } from "@/lib/jobMessageFormat";
import {
  DueDiligenceMember,
  JanitorReviewChecklist,
  MemberChecklistTick,
  SoquijManualResult,
  checklistTargetMembers,
  employerContactLine,
  facebookCheckLink,
  flagsForMember,
  landlordContactLine,
  memberChecklistKeys,
  setMemberFlag,
  telHref,
} from "@/lib/janitorChecklist";

const CHECK_LABELS: Record<MemberChecklistTick, AdminMessageKey> = {
  called_employer: "reviewCheckEmployer",
  called_landlord: "reviewCheckLandlord",
  checked_social: "reviewCheckSocial",
};

const SOQUIJ_RESULT_OPTIONS: {
  value: SoquijManualResult;
  label: AdminMessageKey;
}[] = [
  { value: "clear", label: "reviewSoquijClear" },
  { value: "possible_match", label: "reviewSoquijPossibleMatch" },
  { value: "match_saved", label: "reviewSoquijMatchSaved" },
];

function MetaLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={adminUi.link}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </a>
  );
}

function CheckMeta({
  member,
  checkKey,
}: {
  member: DueDiligenceMember;
  checkKey: keyof MemberChecklistFlags;
}) {
  const { t } = useAdminCopy();

  // Full-width under the label on phones; sit beside on sm+.
  const metaClass =
    "text-xs text-[var(--ml-steel)] basis-full sm:basis-auto";

  if (checkKey === "called_employer") {
    const contact = employerContactLine(member);
    return (
      <span className={metaClass}>
        {contact ? (
          contact.tel ? (
            <MetaLink href={contact.tel}>{contact.label}</MetaLink>
          ) : (
            contact.label
          )
        ) : (
          t("reviewCheckNoEmployerContact")
        )}
      </span>
    );
  }

  if (checkKey === "called_landlord") {
    if (member.no_previous_landlord_contact && !member.landlord_phone) {
      return (
        <span className={metaClass}>{t("reviewCheckNoLandlordContact")}</span>
      );
    }
    const contact = landlordContactLine(member);
    if (!contact) {
      return (
        <span className={metaClass}>{t("reviewCheckNoLandlordContact")}</span>
      );
    }
    return (
      <span className={metaClass}>
        {contact.tel ? (
          <MetaLink href={contact.tel}>{contact.label}</MetaLink>
        ) : (
          contact.label
        )}
      </span>
    );
  }

  const fb = facebookCheckLink(member);
  return (
    <span className={metaClass}>
      {fb ? (
        <MetaLink href={fb.href}>
          {fb.provided
            ? t("reviewCheckOpenFacebook")
            : t("reviewCheckSearchFacebook")}
        </MetaLink>
      ) : (
        t("reviewCheckNoFacebook")
      )}
    </span>
  );
}

export default function MemberDueDiligenceChecks({
  members,
  checklist,
  disabled,
  onChange,
  onOpenId,
  onSoquijResultChange,
  savingSoquijMemberId,
  showLegacyHousehold,
}: {
  members: DueDiligenceMember[];
  checklist: JanitorReviewChecklist;
  disabled?: boolean;
  onChange?: (next: JanitorReviewChecklist) => void;
  onOpenId?: (member: DueDiligenceMember) => void;
  onSoquijResultChange?: (
    memberId: number,
    result: SoquijManualResult
  ) => void;
  savingSoquijMemberId?: number | null;
  /** Read-only household ticks from pre-per-member storage. */
  showLegacyHousehold?: boolean;
}) {
  const { t } = useAdminCopy();
  const targets = checklistTargetMembers(members);

  if (showLegacyHousehold && checklist.legacy) {
    return (
      <div className="space-y-3">
        <p className="text-xs text-[var(--ml-steel)]">{t("reviewCheckLegacyNote")}</p>
        {(
          [
            ["called_employer", "reviewCheckEmployer"],
            ["called_landlord", "reviewCheckLandlord"],
            ["checked_social", "reviewCheckSocial"],
          ] as const
        ).map(([key, labelKey]) => (
          <label
            key={key}
            className="flex items-start gap-3 text-sm text-[var(--ml-ink)]"
          >
            <input
              type="checkbox"
              className="mt-0.5"
              checked={Boolean(checklist[key])}
              disabled
              readOnly
            />
            <span>{t(labelKey)}</span>
          </label>
        ))}
      </div>
    );
  }

  if (!targets.length) {
    return (
      <p className="text-sm text-[var(--ml-steel)]">{t("reviewCheckNoTargets")}</p>
    );
  }

  return (
    <div className="space-y-5">
      {targets.map((member) => {
        const flags = flagsForMember(checklist, member.id);
        const keys = memberChecklistKeys(member);
        const phoneTel = telHref(member.phone);
        const idDocId = member.identity?.id_document_id;
        const savingSoquij = savingSoquijMemberId === member.id;
        return (
          <div
            key={member.id}
            className="space-y-2 border-t border-[var(--ml-line)] pt-3 first:border-t-0 first:pt-0"
          >
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <p className="text-sm font-medium text-[var(--ml-ink)]">
                {member.name}
                <span className="ml-2 text-xs font-normal text-[var(--ml-steel)]">
                  {member.role}
                </span>
              </p>
              {idDocId && onOpenId ? (
                <button
                  type="button"
                  className={`text-xs ${adminUi.link}`}
                  disabled={disabled}
                  onClick={() => onOpenId(member)}
                >
                  {t("reviewCheckOpenId")}
                </button>
              ) : null}
              {member.phone ? (
                phoneTel ? (
                  <MetaLink href={phoneTel}>
                    <span className="text-xs">{member.phone}</span>
                  </MetaLink>
                ) : (
                  <span className="text-xs text-[var(--ml-steel)]">{member.phone}</span>
                )
              ) : null}
            </div>
            {keys.map((key) => (
              <label
                key={key}
                className="flex items-start gap-3 text-sm text-[var(--ml-ink)]"
              >
                <input
                  type="checkbox"
                  className="mt-0.5 shrink-0"
                  checked={flags[key]}
                  disabled={disabled || !onChange}
                  onChange={(event) => {
                    if (!onChange) return;
                    onChange(
                      setMemberFlag(
                        checklist,
                        member.id,
                        key,
                        event.target.checked
                      )
                    );
                  }}
                />
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span>{t(CHECK_LABELS[key])}</span>
                  <CheckMeta member={member} checkKey={key} />
                </span>
              </label>
            ))}
            <section className="space-y-3 rounded-md border border-[var(--ml-line)] bg-[var(--ml-paper)] p-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--ml-ink)]">
                    {t("reviewCheckSoquij")}
                  </p>
                  <p className="mt-1 break-words text-xs text-[var(--ml-steel)]">
                    {t("reviewSoquijSearchName")}: {member.name}
                  </p>
                </div>
                <a
                  className={`${adminUi.btnSecondary} min-h-10 shrink-0`}
                  href={SOQUIJ_SEARCH_URL}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("reviewSoquijOpen")}
                </a>
              </div>
              <div
                className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                role="group"
                aria-label={t("reviewSoquijChooseResult")}
              >
                {SOQUIJ_RESULT_OPTIONS.map((option) => {
                  const selected = flags.soquij_manual_result === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      className={`${
                        selected ? adminUi.btnPrimary : adminUi.btnSecondary
                      } min-h-10 justify-center text-sm`}
                      aria-pressed={selected}
                      disabled={disabled || !onSoquijResultChange || savingSoquij}
                      onClick={() =>
                        onSoquijResultChange?.(member.id, option.value)
                      }
                    >
                      {t(option.label)}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[var(--ml-steel)]" role="status">
                {savingSoquij
                  ? t("reviewSoquijSaving")
                  : flags.soquij_manual_result
                    ? t("reviewSoquijSaved")
                    : t("reviewSoquijRequired")}
              </p>
            </section>
          </div>
        );
      })}
    </div>
  );
}
