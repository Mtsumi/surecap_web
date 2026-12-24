"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  JanitorReview,
  JanitorReviewMember,
  UploadQuality,
  confirmReviewMemberIdentity,
  fetchJanitorReview,
  fetchReviewCreditConsentBlob,
  fetchReviewDocumentBlob,
  fetchReviewGuarantorOfferEmailDraft,
  fetchReviewRejectionEmailDraft,
  requestJanitorCreditSignature,
  submitJanitorReview,
  uploadJanitorReviewDocument,
} from "@/lib/api";
import { applicationStatusLabel } from "@/lib/adminStatus";
import {
  JANITOR_REVIEW_UPLOAD_TYPES,
  documentTypeLabel,
  formatFileSize,
} from "@/lib/adminDocuments";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { adminUi, applicationStatusClass } from "@/lib/adminUi";
import { ACCEPTED_UPLOAD_TYPES } from "@/lib/documentUpload";
import { facebookLink } from "@/lib/facebookSearch";
import {
  uploadQualityBanner,
  uploadQualityTone,
} from "@/lib/uploadQuality";
import RejectionEmailComposer, {
  type RejectionComposeValues,
} from "@/app/admin/components/RejectionEmailComposer";
import SteveCreditDecision from "@/app/admin/components/SteveCreditDecision";
import MemberIdentityPanel, {
  IdentityGateBanner,
  IdentityUnlockStrip,
} from "@/app/admin/components/MemberIdentityPanel";
import MemberDueDiligenceChecks from "@/app/admin/components/MemberDueDiligenceChecks";
import CreditCheckReadyHint from "@/app/admin/components/CreditCheckReadyHint";
import LocaleToggle from "@/components/LocaleToggle";
import { useAdminCopy } from "@/app/admin/AdminLocaleContext";
import type { AdminMessageKey } from "@/lib/adminI18n";
import {
  checklistComplete as memberChecklistComplete,
  emptyChecklist,
  parseChecklist,
  type JanitorReviewChecklist,
} from "@/lib/janitorChecklist";

function roleLabel(role: string, t: (key: AdminMessageKey) => string): string {
  switch (role) {
    case "primary":
      return t("reviewRolePrimary");
    case "roommate":
      return t("reviewRoleRoommate");
    case "guarantor":
      return t("reviewRoleGuarantor");
    default:
      return role;
  }
}

function ContactRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  const isUrl = value.startsWith("http://") || value.startsWith("https://");
  return (
    <div>
      <dt className="admin-field-label">{label}</dt>
      <dd className="admin-field-value">
        {isUrl ? (
          <a href={value} target="_blank" rel="noreferrer" className={adminUi.link}>
            {value}
          </a>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

function FacebookRow({ member }: { member: JanitorReviewMember }) {
  const link = facebookLink(member.facebook_url, member.name);
  if (!link) return null;
  return (
    <div>
      <dt className="admin-field-label">Facebook</dt>
      <dd className="admin-field-value">
        <a href={link.href} target="_blank" rel="noreferrer" className={adminUi.link}>
          {link.label}
        </a>
      </dd>
    </div>
  );
}

function CreditConsentPreview({
  token,
  documentId,
}: {
  token: string;
  documentId: number;
}) {
  const { locale, t } = useAdminCopy();
  const tRef = useRef(t);
  tRef.current = t;
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    fetchReviewCreditConsentBlob(token, documentId, "inline")
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          formatAdminFetchError(
            err,
            localeRef.current,
            tRef.current("reviewPdfOpenError")
          )
        );
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [documentId, token]);

  const download = async () => {
    try {
      const blob = await fetchReviewCreditConsentBlob(token, documentId, "attachment");
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "credit_consent.pdf";
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (err: unknown) {
      setError(formatAdminFetchError(err, locale, t("reviewPdfDownloadError")));
    }
  };

  return (
    <div className="sm:col-span-2">
      <dt className="admin-field-label">{t("reviewCreditConsent")}</dt>
      <dd className="admin-field-value">
        <button type="button" onClick={() => void download()} className={adminUi.link}>
          {t("reviewDownloadPdf")}
        </button>
        {error ? <p className="mt-1 text-sm text-[#7f1d1d]">{error}</p> : null}
        {blobUrl ? (
          <iframe
            title={t("reviewCreditConsent")}
            src={blobUrl}
            className="mt-3 h-80 w-full rounded border border-[var(--ml-line)] bg-white"
          />
        ) : !error ? (
          <p className="mt-2 text-sm text-[var(--ml-steel)]">{t("reviewPdfLoading")}</p>
        ) : null}
      </dd>
    </div>
  );
}

function MemberCard({
  member,
  token,
  disabled,
  submitting,
  onIdentityUpdated,
  onIdentityFlash,
}: {
  member: JanitorReviewMember;
  token: string;
  disabled?: boolean;
  submitting?: boolean;
  onIdentityUpdated: (review: JanitorReview) => void;
  onIdentityFlash?: (message: string) => void;
}) {
  const { locale, t } = useAdminCopy();
  const [idPreviewUrl, setIdPreviewUrl] = useState<string | null>(null);
  const [idIsPdf, setIdIsPdf] = useState(false);
  const [idError, setIdError] = useState<string | null>(null);
  const [identityBusy, setIdentityBusy] = useState(false);
  const [docType, setDocType] = useState(JANITOR_REVIEW_UPLOAD_TYPES[0]);
  const [docFiles, setDocFiles] = useState<File[]>([]);
  const [docFileInputKey, setDocFileInputKey] = useState(0);
  const [docsBusy, setDocsBusy] = useState<"upload" | "sign" | null>(null);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [uploadQuality, setUploadQuality] = useState<UploadQuality | null>(null);
  const signStorageKey = `janitor-credit-sign:${token}:${member.id}`;
  const [signRequested, setSignRequested] = useState(false);
  const canUpload = Boolean(member.can_upload_documents) && !disabled;
  const consentSigned = Boolean(member.credit_consent_signed);
  const apiPending = Boolean(member.credit_consent_signature_pending);
  const signaturePending = apiPending || signRequested;
  const qualityBanner = uploadQualityBanner(uploadQuality, locale);
  const qualityTone = uploadQualityTone(uploadQuality);

  useEffect(() => {
    return () => {
      if (idPreviewUrl) URL.revokeObjectURL(idPreviewUrl);
    };
  }, [idPreviewUrl]);

  useEffect(() => {
    // Prefer server pending; clear sticky local/session state when the token expires.
    if (apiPending || consentSigned) {
      setSignRequested(true);
      return;
    }
    try {
      window.sessionStorage.removeItem(signStorageKey);
    } catch {
      /* ignore */
    }
    setSignRequested(false);
  }, [apiPending, consentSigned, signStorageKey]);

  async function openDoc(
    docId: number | null | undefined,
    failMessage: string
  ) {
    if (!docId) return;
    setIdError(null);
    try {
      const blob = await fetchReviewDocumentBlob(token, docId, "inline");
      if (idPreviewUrl) URL.revokeObjectURL(idPreviewUrl);
      setIdIsPdf(
        blob.type.includes("pdf") || blob.type === "application/octet-stream"
      );
      setIdPreviewUrl(URL.createObjectURL(blob));
      const refreshed = await fetchJanitorReview(token);
      onIdentityUpdated(refreshed);
    } catch (err: unknown) {
      setIdError(formatAdminFetchError(err, locale, failMessage));
    }
  }

  async function openId() {
    await openDoc(member.identity?.id_document_id, t("reviewIdOpenError"));
  }

  async function openSelfie() {
    await openDoc(member.identity?.selfie_document_id, t("reviewSelfieOpenError"));
  }

  async function confirm(met: boolean, selfieMatches = false) {
    setIdentityBusy(true);
    try {
      const updated = await confirmReviewMemberIdentity(token, member.id, met, {
        idPhotoMatches: met ? true : undefined,
        selfieMatches,
      });
      onIdentityUpdated(updated);
      if (selfieMatches) {
        onIdentityFlash?.(t("reviewSelfieMatchFlash").replace("{name}", member.name));
      } else if (met) {
        onIdentityFlash?.(t("reviewMetFlash").replace("{name}", member.name));
      } else {
        onIdentityFlash?.(t("reviewSelfieFlash").replace("{name}", member.name));
      }
    } catch (err: unknown) {
      setIdError(formatAdminFetchError(err, locale, t("reviewIdentityConfirmFail")));
    } finally {
      setIdentityBusy(false);
    }
  }

  async function uploadDoc() {
    if (docFiles.length === 0 || !canUpload) return;
    setDocsBusy("upload");
    setDocsError(null);
    setUploadQuality(null);
    try {
      let lastQuality: UploadQuality | null = null;
      for (const file of docFiles) {
        const result = await uploadJanitorReviewDocument(
          token,
          member.id,
          docType,
          file
        );
        onIdentityUpdated(result.review);
        lastQuality = result.quality;
      }
      setUploadQuality(lastQuality);
      setDocFiles([]);
      setDocFileInputKey((k) => k + 1);
      onIdentityFlash?.(t("reviewDocsUploadOk").replace("{name}", member.name));
    } catch (err: unknown) {
      setDocsError(formatAdminFetchError(err, locale, t("reviewDocsUploadFail")));
    } finally {
      setDocsBusy(null);
    }
  }

  async function askSign() {
    if (!canUpload || consentSigned) return;
    if (!(member.email || "").trim()) {
      setDocsError(t("reviewAskSignNoEmail"));
      return;
    }
    setDocsBusy("sign");
    setDocsError(null);
    try {
      const updated = await requestJanitorCreditSignature(token, member.id, locale);
      onIdentityUpdated(updated);
      setSignRequested(true);
      try {
        window.sessionStorage.setItem(signStorageKey, "1");
      } catch {
        /* ignore quota / private mode */
      }
      onIdentityFlash?.(t("reviewAskSignOk").replace("{name}", member.name));
    } catch (err: unknown) {
      setDocsError(formatAdminFetchError(err, locale, t("reviewAskSignFail")));
    } finally {
      setDocsBusy(null);
    }
  }

  const documents = member.documents ?? [];

  return (
    <section className={adminUi.card}>
      <div className={adminUi.cardHeader}>
        <h2 className="text-sm font-semibold text-[var(--ml-ink)]">
          {member.name}{" "}
          <span className="font-normal text-[var(--ml-steel)]">
            · {roleLabel(member.role, t)}
          </span>
        </h2>
      </div>
      <dl className={`${adminUi.cardPad} grid gap-3 sm:grid-cols-2`}>
        <MemberIdentityPanel
          memberId={member.id}
          memberName={member.name}
          identity={member.identity}
          disabled={disabled}
          submitting={submitting || identityBusy}
          onOpenId={openId}
          onOpenSelfie={openSelfie}
          onConfirmMet={() => confirm(true)}
          onConfirmNotMet={() => confirm(false)}
          onConfirmSelfieMatch={() => confirm(false, true)}
          guarantor={member.role === "guarantor"}
        />
        {idError ? (
          <div className="sm:col-span-2 text-sm text-[#7f1d1d]">{idError}</div>
        ) : null}
        {idPreviewUrl ? (
          <div className="sm:col-span-2">
            {idIsPdf ? (
              <iframe
                title={t("reviewIdDocAlt")}
                src={idPreviewUrl}
                className="mt-1 h-80 w-full rounded border border-[var(--ml-line)] bg-white"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={idPreviewUrl}
                alt={t("reviewIdDocAlt")}
                className="mt-1 max-h-96 w-full rounded border border-[var(--ml-line)] object-contain bg-white"
              />
            )}
          </div>
        ) : null}
        <ContactRow label={t("reviewLandlord")} value={member.landlord_name} />
        <ContactRow label={t("reviewLandlordPhone")} value={member.landlord_phone} />
        {member.no_previous_landlord_contact ? (
          <ContactRow
            label={t("reviewPrevLandlord")}
            value={t("reviewPrevLandlordNone")}
          />
        ) : (
          <>
            <ContactRow
              label={t("reviewPrevLandlord")}
              value={member.previous_landlord_name}
            />
            <ContactRow
              label={t("reviewPrevLandlordPhone")}
              value={member.previous_landlord_phone}
            />
          </>
        )}
        <ContactRow label={t("reviewEmployer")} value={member.employer_name} />
        <ContactRow label={t("reviewHr")} value={member.hr_name} />
        <ContactRow label={t("reviewHrPhone")} value={member.hr_phone} />
        <FacebookRow member={member} />
        <ContactRow label="LinkedIn" value={member.linkedin_url} />
        <div className="sm:col-span-2">
          <dt className="admin-field-label">{t("reviewDocsTitle")}</dt>
          <dd className="admin-field-value">
            {documents.length === 0 ? (
              <p className="text-[var(--ml-steel)]">{t("reviewDocsEmpty")}</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {documents.map((doc) => (
                  <li key={doc.id}>
                    <button
                      type="button"
                      className={adminUi.link}
                      onClick={() =>
                        void openDoc(doc.id, t("reviewDocsUploadFail"))
                      }
                    >
                      {documentTypeLabel(doc.document_type)}
                    </button>
                    <span className="text-[var(--ml-steel)]">
                      {" "}
                      · {doc.original_filename}
                      {doc.byte_size
                        ? ` · ${formatFileSize(doc.byte_size)}`
                        : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {canUpload ? (
              <div className="mt-3 space-y-2 rounded border border-[var(--ml-line)] bg-white p-3">
                <label className="block text-xs font-medium text-[var(--ml-steel)]">
                  {t("reviewDocsType")}
                  <select
                    className="mt-1 w-full rounded border border-[var(--ml-line)] px-2 py-1.5 text-sm text-[var(--ml-ink)]"
                    value={docType}
                    disabled={Boolean(docsBusy) || submitting}
                    onChange={(e) => setDocType(e.target.value)}
                  >
                    {JANITOR_REVIEW_UPLOAD_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {documentTypeLabel(type)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-medium text-[var(--ml-steel)]">
                  {t("reviewDocsFile")}
                  <input
                    key={docFileInputKey}
                    type="file"
                    multiple
                    accept={ACCEPTED_UPLOAD_TYPES}
                    className="mt-1 block w-full text-sm"
                    disabled={Boolean(docsBusy) || submitting}
                    onChange={(e) =>
                      setDocFiles(Array.from(e.target.files ?? []))
                    }
                  />
                </label>
                {docFiles.length > 1 ? (
                  <p className="text-xs text-[var(--ml-steel)]">
                    {docFiles.length}{" "}
                    {locale === "fr" ? "fichiers" : "files"}
                  </p>
                ) : null}
                <button
                  type="button"
                  className={adminUi.btnSecondary}
                  disabled={
                    docFiles.length === 0 || Boolean(docsBusy) || submitting
                  }
                  onClick={() => void uploadDoc()}
                >
                  {docsBusy === "upload"
                    ? t("reviewDocsUploading")
                    : t("reviewDocsUpload")}
                </button>
                {qualityBanner ? (
                  <p
                    className={
                      qualityTone === "fail"
                        ? "text-sm text-[#7f1d1d]"
                        : "text-sm text-[#92400e]"
                    }
                    role="status"
                  >
                    {qualityBanner}
                  </p>
                ) : null}
              </div>
            ) : null}
          </dd>
        </div>
        {member.credit_consent_document_id ? (
          <CreditConsentPreview token={token} documentId={member.credit_consent_document_id} />
        ) : (
          <div className="sm:col-span-2">
            <dt className="admin-field-label">{t("reviewCreditConsent")}</dt>
            <dd className="admin-field-value text-[var(--ml-steel)]">
              {consentSigned
                ? t("reviewCreditConsent")
                : t("reviewCreditConsentUnsigned")}
              {canUpload && !consentSigned ? (
                <div className="mt-2">
                  <button
                    type="button"
                    className={adminUi.btnSecondary}
                    disabled={
                      Boolean(docsBusy) || submitting || signaturePending
                    }
                    onClick={() => void askSign()}
                  >
                    {docsBusy === "sign"
                      ? t("reviewAskSignSending")
                      : signaturePending
                        ? t("reviewAskSignSent")
                        : t("reviewAskSign")}
                  </button>
                </div>
              ) : null}
            </dd>
          </div>
        )}
        {docsError ? (
          <div className="sm:col-span-2 text-sm text-[#7f1d1d]">{docsError}</div>
        ) : null}
      </dl>
    </section>
  );
}

export default function ReviewForm({ token }: { token: string }) {
  const { locale, setLocale, t } = useAdminCopy();
  const [review, setReview] = useState<JanitorReview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creditCheckError, setCreditCheckError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showRefuse, setShowRefuse] = useState(false);
  const [showOffer, setShowOffer] = useState(false);
  const [checklist, setChecklist] =
    useState<JanitorReviewChecklist>(emptyChecklist);
  const [stripBusy, setStripBusy] = useState(false);
  const [stripIdPreviewUrl, setStripIdPreviewUrl] = useState<string | null>(null);
  const [stripIdIsPdf, setStripIdIsPdf] = useState(false);
  const [stripIdError, setStripIdError] = useState<string | null>(null);
  const [identityFlash, setIdentityFlash] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (stripIdPreviewUrl) URL.revokeObjectURL(stripIdPreviewUrl);
    };
  }, [stripIdPreviewUrl]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchJanitorReview(token)
      .then((data) => {
        if (cancelled) return;
        setReview(data);
        if (data.checklist) setChecklist(parseChecklist(data.checklist));
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(formatAdminFetchError(err, locale, t("reviewInvalidLink")));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Soft-refresh while waiting for a tenant signature (focus + light poll).
  const awaitingConsentSignature = Boolean(
    review?.members.some(
      (member) =>
        !member.credit_consent_signed && !member.credit_consent_document_id
    )
  );
  useEffect(() => {
    if (!awaitingConsentSignature) return;
    let cancelled = false;
    const refresh = () => {
      if (document.visibilityState === "hidden") return;
      void fetchJanitorReview(token)
        .then((data) => {
          if (cancelled) return;
          setReview(data);
          if (data.checklist) setChecklist(parseChecklist(data.checklist));
        })
        .catch(() => {
          /* keep current review; next tick / focus can retry */
        });
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    const intervalId = window.setInterval(refresh, 15_000);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.clearInterval(intervalId);
    };
  }, [token, awaitingConsentSignature]);

  const allChecked = useMemo(
    () =>
      memberChecklistComplete(
        checklist,
        (review?.members || []).map((m) => ({
          id: m.id,
          role: m.role,
          member_status: m.member_status,
          name: m.name,
          phone: m.phone,
          employer_name: m.employer_name,
          hr_name: m.hr_name,
          hr_phone: m.hr_phone,
          landlord_name: m.landlord_name,
          landlord_phone: m.landlord_phone,
          previous_landlord_name: m.previous_landlord_name,
          previous_landlord_phone: m.previous_landlord_phone,
          no_previous_landlord_contact: m.no_previous_landlord_contact,
          facebook_url: m.facebook_url,
          identity: m.identity,
        }))
      ),
    [checklist, review?.members]
  );

  async function openStripDoc(
    docId: number | null | undefined,
    failMessage: string
  ) {
    if (!docId) return;
    setStripIdError(null);
    setStripBusy(true);
    try {
      const blob = await fetchReviewDocumentBlob(token, docId, "inline");
      if (stripIdPreviewUrl) URL.revokeObjectURL(stripIdPreviewUrl);
      setStripIdIsPdf(
        blob.type.includes("pdf") || blob.type === "application/octet-stream"
      );
      setStripIdPreviewUrl(URL.createObjectURL(blob));
      const refreshed = await fetchJanitorReview(token);
      setReview(refreshed);
    } catch (err: unknown) {
      setStripIdError(formatAdminFetchError(err, locale, failMessage));
    } finally {
      setStripBusy(false);
    }
  }

  async function openStripId(member: JanitorReviewMember) {
    await openStripDoc(member.identity?.id_document_id, t("reviewIdOpenError"));
  }

  async function openStripSelfie(member: JanitorReviewMember) {
    await openStripDoc(member.identity?.selfie_document_id, t("reviewSelfieOpenError"));
  }

  async function confirmStrip(memberId: number, met: boolean, selfieMatches = false) {
    setStripBusy(true);
    setStripIdError(null);
    setIdentityFlash(null);
    try {
      const updated = await confirmReviewMemberIdentity(token, memberId, met, {
        idPhotoMatches: met ? true : undefined,
        selfieMatches,
      });
      setReview(updated);
      const member = updated.members.find((m) => m.id === memberId);
      const name = member?.name || t("reviewTenantFallback");
      if (selfieMatches) {
        setIdentityFlash(t("reviewSelfieMatchFlash").replace("{name}", name));
      } else if (met) {
        setIdentityFlash(t("reviewMetFlash").replace("{name}", name));
      } else {
        setIdentityFlash(t("reviewSelfieFlash").replace("{name}", name));
      }
    } catch (err: unknown) {
      setStripIdError(
        formatAdminFetchError(err, locale, t("reviewIdentityConfirmFail"))
      );
    } finally {
      setStripBusy(false);
    }
  }

  async function runAction(
    action: "request_credit_check" | "accept" | "reject" | "offer_guarantor",
    extra?: {
      reason?: string;
      locale?: "fr" | "en";
      email_subject?: string;
      email_body?: string;
    }
  ): Promise<void> {
    setSubmitting(true);
    setError(null);
    if (action === "request_credit_check") setCreditCheckError(null);
    try {
      const updated = await submitJanitorReview(token, {
        action,
        checklist: action === "request_credit_check" ? checklist : undefined,
        reason: action === "reject" ? extra?.reason : undefined,
        locale:
          action === "reject" || action === "offer_guarantor"
            ? extra?.locale
            : undefined,
        email_subject:
          action === "reject" || action === "offer_guarantor"
            ? extra?.email_subject
            : undefined,
        email_body:
          action === "reject" || action === "offer_guarantor"
            ? extra?.email_body
            : undefined,
      });
      setReview(updated);
      if (updated.checklist) setChecklist(parseChecklist(updated.checklist));
      setShowRefuse(false);
      setShowOffer(false);
    } catch (err: unknown) {
      const message = formatAdminFetchError(err, locale, t("reviewUpdateFailed"));
      setError(message);
      if (action === "request_credit_check") setCreditCheckError(message);
    } finally {
      setSubmitting(false);
    }
  }

  function onRejectCompose(values: RejectionComposeValues) {
    if (!values.email_body.trim()) {
      setError(t("composerBodyRequired"));
      return;
    }
    if (review?.stage === "janitor" && !allChecked) {
      setError(t("reviewRejectNeedChecks"));
      setShowRefuse(false);
      return;
    }
    void runAction("reject", values);
  }

  function onOfferCompose(values: RejectionComposeValues) {
    if (!values.email_body.trim() || !values.email_subject.trim()) {
      setError(t("composerSubjectBodyRequired"));
      return;
    }
    void runAction("offer_guarantor", values);
  }

  if (loading) {
    return <p className={adminUi.empty}>{t("loading")}</p>;
  }

  if (!review) {
    return <p className={adminUi.alertError}>{error || t("reviewInvalidLink")}</p>;
  }

  const unitLine = [review.building_name, review.unit_number, review.building_address]
    .filter(Boolean)
    .join(" · ");

  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--ml-steel)]">
        Montreal Living
      </p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={adminUi.pageTitle}>{t("reviewTitle")}</h1>
          <p className={adminUi.pageSubtitle}>
            {t("reviewApplication").replace("{id}", String(review.application_id))}
            {unitLine ? ` · ${unitLine}` : ""}
            {" · "}
            <Link
              href={`/admin/applications/${review.application_id}`}
              className={adminUi.link}
            >
              {t("reviewAdminFile")}
            </Link>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <LocaleToggle locale={locale} onChange={setLocale} />
          <span className={applicationStatusClass(review.status)}>
            {applicationStatusLabel(review.status, locale)}
          </span>
        </div>
      </div>

      {error ? <p className={`${adminUi.alertError} mt-4`}>{error}</p> : null}
      {identityFlash ? (
        <p className={`${adminUi.alertSuccess} mt-4`}>{identityFlash}</p>
      ) : null}

      {review.stage !== "done" ? (
        <div className="mt-4">
          <IdentityGateBanner
            ready={review.identity?.ready_for_accept !== false}
            blockers={review.identity?.blockers}
            matchFlags={review.identity?.match_flags}
          />
          {/* Janitor: identity actions live inside Vérifications. Steve: strip if still blocked. */}
          {review.stage !== "janitor" ? (
            <IdentityUnlockStrip
              disabled={false}
              submitting={submitting || stripBusy}
              items={review.members
                .filter(
                  (m) =>
                    m.identity?.applies &&
                    m.identity.ready_for_accept === false
                )
                .map((m) => ({
                  memberId: m.id,
                  name: m.name,
                  identity: m.identity!,
                  onOpenId: () => openStripId(m),
                  onOpenSelfie: () => openStripSelfie(m),
                  onConfirmMet: () => confirmStrip(m.id, true),
                  onConfirmNotMet: () => confirmStrip(m.id, false),
                  onConfirmSelfieMatch: () => confirmStrip(m.id, false, true),
                  guarantor: m.role === "guarantor",
                }))}
            />
          ) : null}
          {stripIdError ? (
            <p className={`${adminUi.alertError} mt-2`}>{stripIdError}</p>
          ) : null}
          {stripIdPreviewUrl ? (
            <div className="mt-3">
              {stripIdIsPdf ? (
                <iframe
                  title={t("reviewStripIdAlt")}
                  src={stripIdPreviewUrl}
                  className="h-80 w-full rounded border border-[var(--ml-line)] bg-white"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={stripIdPreviewUrl}
                  alt={t("reviewStripIdAlt")}
                  className="max-h-96 w-full rounded border border-[var(--ml-line)] object-contain bg-white"
                />
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {review.stage === "done" ? (
        <section className={`${adminUi.cardPad} ${adminUi.card} mt-6`}>
          <p className="text-sm text-[var(--ml-ink)]">
            {review.token_expired
              ? t("reviewLinkExpired")
              : review.status === "accepted"
                ? t("reviewApproved")
                : review.status === "rejected"
                  ? t("reviewRejected")
                  : t("reviewAlreadyDecided")}
          </p>
          {review.rejection_reason ? (
            <p className={`${adminUi.pageSubtitle} mt-2`}>
              {t("reviewRejectReason").replace("{reason}", review.rejection_reason)}
            </p>
          ) : null}
          {review.rejection_email_body || review.rejection_email_subject ? (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-medium text-[var(--ml-ink)]">
                {t("reviewViewSentEmail")}
                {review.rejection_email_locale
                  ? ` (${review.rejection_email_locale.toUpperCase()})`
                  : ""}
              </summary>
              <div className="mt-2 space-y-2">
                {review.rejection_email_subject ? (
                  <p className="text-[var(--ml-steel)]">
                    {t("reviewSubjectPrefix").replace(
                      "{subject}",
                      review.rejection_email_subject
                    )}
                  </p>
                ) : null}
                {review.rejection_email_body ? (
                  <pre className="whitespace-pre-wrap rounded border border-[var(--ml-line)] bg-white p-3 text-xs text-[var(--ml-ink)]">
                    {review.rejection_email_body}
                  </pre>
                ) : null}
              </div>
            </details>
          ) : null}
        </section>
      ) : null}

      <div className={`${adminUi.sectionGap} mt-6`}>
        {review.members.map((member) => (
          <MemberCard
            key={member.id}
            member={member}
            token={token}
            disabled={review.stage === "done"}
            submitting={submitting}
            onIdentityUpdated={setReview}
            onIdentityFlash={setIdentityFlash}
          />
        ))}
      </div>

      {review.stage !== "done" ? (
        <section className={`${adminUi.card} mt-8`} id="verifications-section">
          <div className={adminUi.cardHeader}>
            <h2 className={adminUi.sectionTitle}>{t("reviewChecksTitle")}</h2>
            <p className={adminUi.pageSubtitle}>
              {review.stage === "janitor"
                ? t("reviewChecksJanitor")
                : t("reviewChecksSteve")}
            </p>
          </div>
          <div className={`${adminUi.cardPad} space-y-4`}>
            <label className="flex items-start gap-3 text-sm text-[var(--ml-ink)]">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={review.identity?.ready_for_accept !== false}
                disabled
                readOnly
              />
              <span>
                {t("reviewIdentityConfirmedCheckbox")}
                {review.stage === "janitor" &&
                review.identity?.ready_for_accept === false ? (
                  <span className="mt-0.5 block text-[var(--ml-steel)]">
                    {t("reviewIdentityOpenThenYesNo")}
                  </span>
                ) : null}
              </span>
            </label>
            {review.stage === "janitor" &&
            review.identity?.ready_for_accept === false ? (
              <div className="space-y-3 border-t border-[var(--ml-line)] pt-3">
                <p className="text-sm font-medium text-[var(--ml-ink)]">
                  {t("reviewTenantsIdentity")}
                </p>
                {review.members
                  .filter(
                    (m) =>
                      m.identity?.applies &&
                      m.identity.ready_for_accept === false
                  )
                  .map((m) => (
                    <MemberIdentityPanel
                      key={m.id}
                      memberId={m.id}
                      memberName={m.name}
                      identity={m.identity}
                      disabled={false}
                      submitting={submitting || stripBusy}
                      anchor
                      onOpenId={() => openStripId(m)}
                      onOpenSelfie={() => openStripSelfie(m)}
                      onConfirmMet={() => confirmStrip(m.id, true)}
                      onConfirmNotMet={() => confirmStrip(m.id, false)}
                      onConfirmSelfieMatch={() => confirmStrip(m.id, false, true)}
                      guarantor={m.role === "guarantor"}
                    />
                  ))}
              </div>
            ) : null}
            <div className="border-t border-[var(--ml-line)] pt-3">
              <MemberDueDiligenceChecks
                members={review.members}
                checklist={checklist}
                disabled={
                  review.stage !== "janitor" || submitting || showRefuse
                }
                onChange={
                  review.stage === "janitor" && !submitting && !showRefuse
                    ? setChecklist
                    : undefined
                }
                onOpenId={(m) => {
                  const full = review.members.find((x) => x.id === m.id);
                  if (full) void openStripId(full);
                }}
                showLegacyHousehold={review.stage !== "janitor"}
              />
            </div>
          </div>
        </section>
      ) : null}

      {review.stage === "janitor" ? (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-start">
          <div>
            <button
              type="button"
              disabled={
                !allChecked ||
                submitting ||
                review.identity?.ready_for_accept === false
              }
              className={`${adminUi.btnPrimary} disabled:opacity-50`}
              onClick={() => void runAction("request_credit_check")}
            >
              {t("reviewReadyForCredit")}
            </button>
            <CreditCheckReadyHint
              checklist={checklist}
              members={review.members}
              identityReady={review.identity?.ready_for_accept !== false}
              checklistComplete={allChecked}
              requestError={creditCheckError}
            />
          </div>
        </div>
      ) : null}

      {review.stage === "steve" ? (
        <SteveCreditDecision
          hasGuarantor={Boolean(review.has_guarantor)}
          offerSentAt={review.guarantor_offer_sent_at}
          submitting={submitting}
          showRefuse={showRefuse}
          showOffer={showOffer}
          acceptDisabled={review.identity?.ready_for_accept === false}
          acceptDisabledReason={
            review.identity?.ready_for_accept === false
              ? t("creditIdentityIncomplete")
              : null
          }
          loadRejectionDraft={({ locale, reason: draftReason }) =>
            fetchReviewRejectionEmailDraft(token, {
              locale,
              reason: draftReason,
            })
          }
          loadOfferDraft={({ locale }) =>
            fetchReviewGuarantorOfferEmailDraft(token, { locale })
          }
          onApprove={() => void runAction("accept")}
          onShowOffer={() => {
            setShowRefuse(false);
            setShowOffer(true);
          }}
          onCancelOffer={() => setShowOffer(false)}
          onConfirmOffer={onOfferCompose}
          onShowRefuse={() => {
            setShowOffer(false);
            setShowRefuse(true);
          }}
          onCancelRefuse={() => setShowRefuse(false)}
          onConfirmRefuse={onRejectCompose}
        />
      ) : null}

      {review.stage === "janitor" ? (
        <div className={`${adminUi.cardPad} ${adminUi.card} mt-6 space-y-3`}>
          {!showRefuse ? (
            <button
              type="button"
              disabled={submitting || !allChecked}
              className={`${adminUi.btnDanger} disabled:opacity-50`}
              onClick={() => setShowRefuse(true)}
            >
              {t("reviewRefuse")}
            </button>
          ) : (
            <RejectionEmailComposer
              loadDraft={({ locale, reason: draftReason }) =>
                fetchReviewRejectionEmailDraft(token, {
                  locale,
                  reason: draftReason,
                })
              }
              submitting={submitting}
              onCancel={() => setShowRefuse(false)}
              onConfirm={onRejectCompose}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
