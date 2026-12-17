"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ACCEPTED_ID_UPLOAD_TYPES,
  ACCEPTED_UPLOAD_TYPES,
} from "@/lib/documentUpload";
import {
  EmploymentType,
  employmentAllowsAdditionalIncome,
  employmentRequiresIncome,
  incomeSlotSupportsPhotoCapture,
  incomeUploadComplete,
  isOptionalIncomeSlot,
  mainIncomeDocumentSlots,
  staleIncomeDocumentTypes,
} from "@/lib/incomeUpload";
import IdCameraCapture from "./IdCameraCapture";
import { compressImageForUpload, uploadFileTooLargeMessage } from "@/lib/compressImage";
import {
  MemberDocument,
  deleteInviteDocument,
  deleteMemberDocument,
  formatUploadErrorMessage,
  listInviteDocuments,
  listMemberDocuments,
  uploadInviteDocument,
  uploadMemberDocument,
} from "@/lib/api";
import { normalizeUploadFile } from "@/lib/normalizeUploadFile";
import { Locale, MessageKey, t } from "@/lib/i18n";
import { formatClientFetchError } from "@/lib/clientFetchError";
import {
  uploadQualityBanner,
  uploadQualityTone,
  qualityBySlotFromDocuments,
  mergeMemberDocument,
  removeMemberDocumentType,
  UploadQuality,
} from "@/lib/uploadQuality";

const LIST_LOAD_FAILED =
  "Could not load uploaded documents. Check your connection and try again.";

const SLOT_LABEL: Record<string, MessageKey> = {
  pay_slip_1: "incomePaySlip1",
  pay_slip_2: "incomePaySlip2",
  pay_slip_3: "incomePaySlip3",
  notice_of_assessment_year_1: "incomeNoa1",
  notice_of_assessment_year_2: "incomeNoa2",
  proof_of_income: "incomeProof",
};

const INCOME_DOCUMENT_TYPES = new Set(Object.keys(SLOT_LABEL));

type MemberMode = {
  mode: "member";
  applicationId: number;
  memberId: number;
  uploadToken: string;
};

type InviteMode = {
  mode: "invite";
  inviteToken: string;
};

type Props = (MemberMode | InviteMode) & {
  locale: Locale;
  employmentType: EmploymentType;
  onEmploymentTypeChange: (type: EmploymentType) => void;
  onDocumentsChange?: (documents: MemberDocument[]) => void;
  showNoIncomeOption?: boolean;
  /** Guarantor-pays is for applicants only (primary / roommate), not invitee guarantors. */
  showGuarantorPaysOption?: boolean;
  /** When set, guarantor_pays is only allowed if the household already has a guarantor. */
  householdHasGuarantor?: boolean | null;
  /** Require proof_of_income when applicant declared an additional source. */
  requireAdditionalProof?: boolean;
  /**
   * Mount point for the additional-income proof slot (inside the checkbox card).
   * When set with requireAdditionalProof, proof_of_income renders here via portal.
   */
  additionalProofHost?: HTMLElement | null;
  /** Early apply gate: only the first payslip slot, no employment picker. */
  earlyPayslipOnly?: boolean;
};

function documentsEqual(a: MemberDocument[], b: MemberDocument[]): boolean {
  if (a.length !== b.length) return false;
  return a.every(
    (doc, index) =>
      doc.id === b[index]?.id && doc.document_type === b[index]?.document_type
  );
}

export default function StepIncomeUpload(props: Props) {
  const {
    locale,
    employmentType,
    onEmploymentTypeChange,
    onDocumentsChange,
    showNoIncomeOption = true,
    showGuarantorPaysOption = true,
    householdHasGuarantor = null,
    requireAdditionalProof = false,
    additionalProofHost = null,
    earlyPayslipOnly = false,
  } = props;
  const incomeOptions = { requireAdditionalProof };
  const isMember = props.mode === "member";
  const applicationId = isMember ? props.applicationId : 0;
  const memberId = isMember ? props.memberId : 0;
  const uploadToken = isMember ? props.uploadToken : "";
  const inviteToken = props.mode === "invite" ? props.inviteToken : "";

  const [documents, setDocuments] = useState<MemberDocument[]>([]);
  const [qualityBySlot, setQualityBySlot] = useState<Record<string, UploadQuality>>({});
  const [loadingList, setLoadingList] = useState(true);
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraSlot, setCameraSlot] = useState<string | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const cameraInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const localeRef = useRef(locale);
  localeRef.current = locale;

  const uploadErrorMessage = (e: unknown) => {
    if (e instanceof Error && e.message.includes("Unknown document type: pay_slip_3")) {
      return formatUploadErrorMessage(e.message);
    }
    return formatClientFetchError(e, locale, t(locale, "uploadFailed"));
  };

  const onDocumentsChangeRef = useRef(onDocumentsChange);
  onDocumentsChangeRef.current = onDocumentsChange;

  const publishDocuments = useCallback((next: MemberDocument[]) => {
    setQualityBySlot(qualityBySlotFromDocuments(next));
    setDocuments((prev) => {
      if (documentsEqual(prev, next)) return prev;
      onDocumentsChangeRef.current?.(next);
      return next;
    });
  }, []);

  const applyDocumentUpdate = useCallback(
    (updater: (prev: MemberDocument[]) => MemberDocument[]) => {
      setDocuments((prev) => {
        const next = updater(prev);
        setQualityBySlot(qualityBySlotFromDocuments(next));
        if (documentsEqual(prev, next)) return prev;
        onDocumentsChangeRef.current?.(next);
        return next;
      });
    },
    []
  );

  const refreshDocuments = useCallback(async () => {
    setLoadingList(true);
    try {
      const list = isMember
        ? await listMemberDocuments(applicationId, memberId, uploadToken)
        : await listInviteDocuments(inviteToken);
      publishDocuments(list);
    } catch (e) {
      setError(
        formatClientFetchError(e, localeRef.current, LIST_LOAD_FAILED)
      );
    } finally {
      setLoadingList(false);
    }
  }, [
    isMember,
    applicationId,
    memberId,
    uploadToken,
    inviteToken,
    publishDocuments,
  ]);

  useEffect(() => {
    void refreshDocuments();
  }, [refreshDocuments]);

  const removeDocument = async (documentType: string) => {
    setError(null);
    setBusySlot(documentType);
    try {
      if (props.mode === "member") {
        await deleteMemberDocument(
          props.applicationId,
          props.memberId,
          props.uploadToken,
          documentType
        );
      } else {
        await deleteInviteDocument(props.inviteToken, documentType);
      }
      applyDocumentUpdate((prev) => removeMemberDocumentType(prev, documentType));
    } catch (e) {
      setError(uploadErrorMessage(e));
    } finally {
      setBusySlot(null);
    }
  };

  const handleFile = async (documentType: string, file: File | null) => {
    if (!file) return;
    setError(null);
    setBusySlot(documentType);
    try {
      // Read + fix MIME before upload (Android pickers often need this).
      const normalized = await normalizeUploadFile(file);
      const tooLarge = uploadFileTooLargeMessage(normalized);
      if (tooLarge) {
        setError(tooLarge);
        return;
      }
      // Phone camera JPEGs often exceed mobile/proxy body limits.
      const uploadFile = await compressImageForUpload(normalized);
      const uploadResult =
        props.mode === "member"
          ? await uploadMemberDocument(
              props.applicationId,
              props.memberId,
              props.uploadToken,
              documentType,
              uploadFile
            )
          : await uploadInviteDocument(props.inviteToken, documentType, uploadFile);
      const saved: MemberDocument = {
        ...uploadResult.document,
        quality_level: uploadResult.quality.level,
        quality_flags: uploadResult.quality.flags,
        quality_message: uploadResult.quality.message ?? null,
        upload_generation: uploadResult.quality.upload_generation,
      };
      applyDocumentUpdate((prev) => mergeMemberDocument(prev, saved));
    } catch (e) {
      setError(uploadErrorMessage(e));
    } finally {
      setBusySlot(null);
    }
  };

  const openDeviceCamera = (documentType: string) => {
    cameraInputRefs.current[documentType]?.click();
  };

  const openGuidedCamera = (documentType: string) => {
    setError(null);
    setCameraSlot(documentType);
  };

  const handleEmploymentTypeChange = async (nextType: EmploymentType) => {
    if (nextType === employmentType) return;
    const stale = staleIncomeDocumentTypes(
      nextType,
      documents.map((doc) => doc.document_type)
    );
    if (stale.length > 0) {
      setBusySlot("employment_type");
      setError(null);
      try {
        for (const documentType of stale) {
          if (props.mode === "member") {
            await deleteMemberDocument(
              props.applicationId,
              props.memberId,
              props.uploadToken,
              documentType
            );
          } else {
            await deleteInviteDocument(props.inviteToken, documentType);
          }
        }
        applyDocumentUpdate((prev) =>
          prev.filter((doc) => !stale.includes(doc.document_type))
        );
      } catch (e) {
        setError(uploadErrorMessage(e));
        setBusySlot(null);
        return;
      }
      setBusySlot(null);
    }
    onEmploymentTypeChange(nextType);
  };

  const mainSlots = earlyPayslipOnly
    ? (["pay_slip_1"] as const)
    : mainIncomeDocumentSlots(employmentType);
  const switchingType = busySlot === "employment_type";
  const incomeDocTypes = documents
    .filter((doc) => INCOME_DOCUMENT_TYPES.has(doc.document_type))
    .map((doc) => doc.document_type);
  const showAdditionalProofSlot =
    requireAdditionalProof &&
    employmentAllowsAdditionalIncome(employmentType) &&
    additionalProofHost != null;

  const renderSlot = (slot: string, opts?: { requiredInCard?: boolean }): ReactNode => {
    const labelKey =
      slot === "proof_of_income" && employmentType !== "other"
        ? "incomeProofAdditional"
        : SLOT_LABEL[slot];
    const uploaded = documents.find((doc) => doc.document_type === slot);
    const busy = busySlot === slot || switchingType;
    const optional =
      !opts?.requiredInCard &&
      isOptionalIncomeSlot(employmentType, slot, incomeOptions);
    return (
      <div
        key={slot}
        className="rounded border border-[#e7e0d5] bg-white px-4 py-3"
      >
        <p className="text-sm font-medium text-[#292524]">
          {labelKey ? t(locale, labelKey) : slot}
          {optional ? (
            <span className="ml-1 font-normal text-[#78716c]">
              {t(locale, "incomeOptionalSuffix")}
            </span>
          ) : null}
        </p>
        {uploaded && (
          <p className="mt-1 text-xs text-[#3d5a45]">
            {t(locale, "uploadSaved")}: {uploaded.original_filename}
          </p>
        )}
        {qualityBySlot[slot] && (
          <p
            className={`mt-2 rounded px-3 py-2 text-xs leading-relaxed ${
              uploadQualityTone(qualityBySlot[slot]) === "fail"
                ? "border border-[#e7c4c4] bg-[#fdf5f5] text-[#7f1d1d]"
                : "border border-[#f5e6c8] bg-[#fffbeb] text-[#92400e]"
            }`}
          >
            {uploadQualityBanner(qualityBySlot[slot], locale)}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {incomeSlotSupportsPhotoCapture(slot) ? (
            <input
              ref={(element) => {
                cameraInputRefs.current[slot] = element;
              }}
              type="file"
              accept={ACCEPTED_ID_UPLOAD_TYPES}
              capture="environment"
              disabled={busy}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                void handleFile(slot, file);
                e.target.value = "";
              }}
            />
          ) : null}
          <input
            ref={(element) => {
              fileInputRefs.current[slot] = element;
            }}
            type="file"
            accept={ACCEPTED_UPLOAD_TYPES}
            disabled={busy}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              void handleFile(slot, file);
              e.target.value = "";
            }}
          />
          {incomeSlotSupportsPhotoCapture(slot) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => openGuidedCamera(slot)}
              className="rounded border-0 bg-[#e8f0ea] px-3 py-2 text-sm font-medium text-[#1a3d22] transition hover:bg-[#d4e4d6] disabled:opacity-60"
            >
              {uploaded ? t(locale, "idRetakePhoto") : t(locale, "idTakePhoto")}
            </button>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRefs.current[slot]?.click()}
            className="rounded border border-[#c8bfb0] bg-white px-3 py-2 text-sm font-medium text-[#3d3229] transition hover:bg-[#f5f0eb] disabled:opacity-60"
          >
            {uploaded
              ? t(
                  locale,
                  incomeSlotSupportsPhotoCapture(slot)
                    ? "idBrowseFile"
                    : "uploadReplaceFile"
                )
              : t(
                  locale,
                  incomeSlotSupportsPhotoCapture(slot)
                    ? "idBrowseFile"
                    : "uploadChooseFile"
                )}
          </button>
          {uploaded && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void removeDocument(slot)}
              className="text-sm text-[#7f1d1d] underline-offset-2 hover:underline disabled:opacity-60"
            >
              {t(locale, "uploadRemoveFile")}
            </button>
          )}
        </div>
        {busy && busySlot === slot && (
          <p className="mt-1 text-xs text-[#78716c]">
            {t(locale, "uploadStayOnTab")}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="rounded border border-[#d4e4d6] bg-[#fafcfa] px-4 py-5">
      <h3 className="text-sm font-medium text-[#1a3d22]">
        {t(
          locale,
          earlyPayslipOnly
            ? "incomeDocumentsTitle"
            : employmentRequiresIncome(employmentType)
              ? "incomeDocumentsTitle"
              : "incomeEmploymentTitle"
        )}
      </h3>
      {earlyPayslipOnly || employmentRequiresIncome(employmentType) ? (
        <p className="mt-1 text-sm leading-relaxed text-[#57534e]">
          {t(locale, earlyPayslipOnly ? "earlyPayslipHint" : "incomeDocumentsHint")}
        </p>
      ) : null}

      {!earlyPayslipOnly ? (
        <label className="mt-4 block text-sm text-[#57534e]">
          {t(locale, "employmentType")}
          <select
            value={employmentType}
            disabled={switchingType}
            onChange={(e) => {
              void handleEmploymentTypeChange(e.target.value as EmploymentType);
            }}
            className="mt-1 w-full rounded border border-[#e7e0d5] bg-white px-3 py-2.5 text-base text-[#292524] outline-none focus:border-[#3d5a45] disabled:opacity-60"
          >
            <option value="employed">{t(locale, "employmentEmployed")}</option>
            <option value="self_employed">{t(locale, "employmentSelfEmployed")}</option>
            <option value="other">{t(locale, "employmentOther")}</option>
            {showNoIncomeOption ? (
              <option value="no_income">{t(locale, "employmentNoIncome")}</option>
            ) : null}
            {showGuarantorPaysOption ? (
              <option value="guarantor_pays">{t(locale, "employmentGuarantorPays")}</option>
            ) : null}
          </select>
        </label>
      ) : null}

      {!earlyPayslipOnly && !employmentRequiresIncome(employmentType) ? (
        <p className="mt-4 text-sm leading-relaxed text-[#57534e]">
          {t(
            locale,
            employmentType === "guarantor_pays"
              ? "incomeGuarantorPaysHint"
              : "incomeNoIncomeHint"
          )}
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {mainSlots.map((slot) => renderSlot(slot))}
        </div>
      )}

      {employmentType === "guarantor_pays" &&
      householdHasGuarantor === false ? (
        <p className="mt-4 rounded border border-[#e7c4c4] bg-[#fdf5f5] px-3 py-2 text-sm text-[#7f1d1d]">
          {t(locale, "incomeGuarantorPaysNeedsHousehold")}
        </p>
      ) : null}
      {error && (
        <p className="mt-4 rounded border border-[#e7c4c4] bg-[#fdf5f5] px-3 py-2 text-sm text-[#7f1d1d]">
          {error}
        </p>
      )}

      {!loadingList &&
        employmentRequiresIncome(employmentType) &&
        incomeUploadComplete(employmentType, incomeDocTypes, incomeOptions) && (
          <p className="mt-4 text-sm text-[#3d5a45]">
            {t(locale, "incomeUploadComplete")}
          </p>
        )}

      {showAdditionalProofSlot
        ? createPortal(
            <div className="space-y-2">
              <p className="text-xs text-[#78716c]">
                {t(locale, "incomeAdditionalProofUploadHint")}
              </p>
              {renderSlot("proof_of_income", { requiredInCard: true })}
            </div>,
            additionalProofHost
          )
        : null}

      {cameraSlot ? (
        <IdCameraCapture
          locale={locale}
          frame="a4"
          titleKey="incomeCameraTitle"
          alignHintKey="incomeCameraAlignHint"
          onCancel={() => setCameraSlot(null)}
          onCapture={(file) => {
            const documentType = cameraSlot;
            setCameraSlot(null);
            void handleFile(documentType, file);
          }}
          onUseDeviceCamera={() => {
            const documentType = cameraSlot;
            setCameraSlot(null);
            requestAnimationFrame(() => openDeviceCamera(documentType));
          }}
        />
      ) : null}
    </div>
  );
}
