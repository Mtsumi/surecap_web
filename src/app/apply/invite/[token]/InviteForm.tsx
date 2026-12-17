"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AddressAutocomplete from "../../AddressAutocomplete";
import AddressLivedDates from "../../AddressLivedDates";
import CreditConsentSection from "../../CreditConsentSection";
import PhoneField from "../../PhoneField";
import StepDocumentUpload from "../../StepDocumentUpload";
import StepIncomeUpload from "../../StepIncomeUpload";
import GuarantorVisitQuestion from "./GuarantorVisitQuestion";
import {
  type CreditConsent,
  InviteContext,
  InviteeSubmitPayload,
  MemberDocument,
  fetchInvite,
  fetchInviteCreditConsent,
  listInviteDocuments,
  saveInviteIdentityVisit,
  signInviteCreditConsent,
  submitInvite,
} from "@/lib/api";
import { formatClientFetchError } from "@/lib/clientFetchError";
import {
  IdDocumentKind,
  idUploadComplete,
  inferIdKindFromDocumentTypes,
} from "@/lib/documentUpload";
import { incomeUploadComplete, parseMonthlyNetIncome, formatMonthlyNetIncome, employmentRequiresIncome, employmentRequiresGuarantor, employmentAllowsAdditionalIncome, type AdditionalIncomeKind } from "@/lib/incomeUpload";
import { Locale, MessageKey, t } from "@/lib/i18n";
import { useSyncedLocale } from "@/lib/useSyncedLocale";
import LocaleToggle from "@/components/LocaleToggle";
import {
  addressDatePayload,
  formatAddressDateRange,
  toAddressValidationInput,
} from "@/lib/addressFormUtils";
import {
  ApplyValidationCode,
  addressFieldErrors,
  adultMaxDateOfBirthString,
  describeApplyFieldErrors,
  needsPreviousLandlordContactConfirm,
  validateDateOfBirth,
  validatePhoneFormat,
  validatePhones,
} from "@/lib/applyValidation";
import {
  InviteeFieldErrors,
  InviteeFormFields,
  InviteeRole,
  firstInviteeErrorKey,
  inviteeFieldErrors,
} from "@/lib/inviteValidation";
import { mapInviteServerSubmitError } from "@/lib/serverSubmitErrors";
import { guarantorAddressOutsideQuebec } from "@/lib/quebecAddress";

type Step = "personal" | "addresses" | "references" | "review" | "done";

const ROOMMATE_STEPS: Step[] = ["personal", "addresses", "references", "review"];
const GUARANTOR_STEPS: Step[] = ["personal", "addresses", "references", "review"];

const VALIDATION_MESSAGE: Record<ApplyValidationCode, MessageKey> = {
  move_in_too_soon: "validationMoveInTooSoon",
  move_in_before_available: "validationMoveInBeforeAvailable",
  invalid_email: "validationInvalidEmail",
  duplicate_email: "validationDuplicateEmail",
  landlord_hr_same_phone: "validationLandlordHrSamePhone",
  invalid_phone: "validationInvalidPhone",
  required: "fieldRequired",
  address_date_required: "validationAddressDateRequired",
  invalid_address_date_range: "validationInvalidAddressDateRange",
  address_date_in_future: "validationAddressDateInFuture",
  address_dates_chain: "validationAddressDatesChain",
  pick_google_address: "validationPickGoogleAddress",
  address_missing_street_number: "validationAddressMissingStreetNumber",
  date_of_birth_invalid: "validationDateOfBirthInvalid",
  date_of_birth_underage: "validationDateOfBirthUnderage",
  guarantor_required_abroad: "validationGuarantorRequiredAbroad",
  guarantor_address_not_quebec: "validationGuarantorAddressQuebec",
  guarantor_required_pays: "incomeGuarantorPaysNeedsHousehold",
  invite_email_mismatch: "validationInviteEmailMismatch",
};

function splitInvitedName(name: string | null): {
  given_name: string;
  family_name: string;
} {
  if (!name?.trim()) return { given_name: "", family_name: "" };
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return { given_name: parts[0], family_name: "" };
  return { given_name: parts[0], family_name: parts.slice(1).join(" ") };
}

function emptyFields(): InviteeFormFields {
  return {
    given_name: "",
    family_name: "",
    date_of_birth: "",
    email: "",
    phone: "",
    current_address: "",
    current_apartment: "",
    current_place_id: "",
    address_not_in_canada: false,
    previous_address: "",
    previous_apartment: "",
    previous_place_id: "",
    current_address_lived_from: "",
    current_address_lived_to: "",
    still_at_current_address: true,
    previous_address_lived_from: "",
    previous_address_lived_to: "",
    housing_status: "renting",
    lease_in_name: null,
    move_in_date: "",
    landlord_name: "",
    landlord_phone: "",
    previous_landlord_name: "",
    previous_landlord_phone: "",
    no_previous_landlord_contact: false,
    hr_name: "",
    employer_name: "",
    hr_phone: "",
    employment_type: "employed",
    monthly_net_income: "",
    include_additional_income: false,
    additional_income_kind: "",
    additional_monthly_net_income: "",
    referral_source: "",
    facebook_url: "",
    linkedin_url: "",
  };
}

/** Build the submit payload from form state (shared by consent + final submit). */
function buildInviteePayload(
  role: InviteeRole,
  form: InviteeFormFields,
  locale: Locale,
  visitedOrMet: boolean | null = null
): InviteeSubmitPayload {
  const payload: InviteeSubmitPayload = {
    given_name: form.given_name.trim(),
    family_name: form.family_name.trim(),
    date_of_birth: form.date_of_birth,
    email: form.email.trim(),
    phone: form.phone.trim(),
    current_address: form.current_address.trim(),
    employment_type: form.employment_type,
    monthly_net_income: employmentRequiresIncome(form.employment_type)
      ? parseMonthlyNetIncome(form.monthly_net_income) ?? 0
      : 0,
    preferred_locale: locale,
    ...addressDatePayload(form),
  };
  if (
    employmentAllowsAdditionalIncome(form.employment_type) &&
    form.include_additional_income &&
    form.additional_income_kind
  ) {
    payload.additional_income_kind = form.additional_income_kind;
    payload.additional_monthly_net_income =
      parseMonthlyNetIncome(form.additional_monthly_net_income) ?? undefined;
  }
  if (form.current_apartment.trim()) {
    payload.current_apartment = form.current_apartment.trim();
  }
  if (form.address_not_in_canada) {
    payload.address_not_in_canada = true;
  } else if (form.current_place_id) {
    payload.current_place_id = form.current_place_id;
  }
  if (form.previous_address.trim()) {
    payload.previous_address = form.previous_address.trim();
  }
  if (form.previous_apartment.trim()) {
    payload.previous_apartment = form.previous_apartment.trim();
  }
  if (form.previous_place_id) payload.previous_place_id = form.previous_place_id;

  if (role === "roommate") {
    payload.housing_status = form.housing_status;
    if (form.housing_status === "own_home") {
      payload.lease_in_name = false;
    } else {
      payload.lease_in_name = form.lease_in_name === true;
      payload.landlord_name = form.landlord_name.trim();
      payload.landlord_phone = form.landlord_phone.trim();
      if (form.previous_address.trim()) {
        if (form.no_previous_landlord_contact) {
          payload.no_previous_landlord_contact = true;
        } else {
          payload.previous_landlord_name = form.previous_landlord_name.trim();
          payload.previous_landlord_phone = form.previous_landlord_phone.trim();
        }
      }
    }
    if (employmentRequiresIncome(form.employment_type)) {
      payload.employer_name = form.employer_name.trim();
      payload.hr_name = form.hr_name.trim();
      payload.hr_phone = form.hr_phone.trim();
    }
    if (form.referral_source.trim()) payload.referral_source = form.referral_source.trim();
    if (form.facebook_url.trim()) payload.facebook_url = form.facebook_url.trim();
    if (form.linkedin_url.trim()) payload.linkedin_url = form.linkedin_url.trim();
  } else {
    payload.employer_name = form.employer_name.trim();
    payload.hr_name = form.hr_name.trim();
    payload.hr_phone = form.hr_phone.trim();
  }
  if (role === "guarantor" && visitedOrMet !== null) {
    payload.identity_visited_or_met = visitedOrMet;
  }
  return payload;
}

function stepLabel(locale: Locale, step: Step): string {
  const map: Record<Step, MessageKey> = {
    personal: "stepPersonal",
    addresses: "stepAddresses",
    references: "stepReferences",
    review: "stepReview",
    done: "successTitle",
  };
  return t(locale, map[step]);
}

type Props = { token: string };

export default function InviteForm({ token }: Props) {
  const { locale, setLocale } = useSyncedLocale();
  const [context, setContext] = useState<InviteContext | null>(null);
  const [step, setStep] = useState<Step>("personal");
  const [form, setForm] = useState<InviteeFormFields>(emptyFields);
  const [fieldErrors, setFieldErrors] = useState<InviteeFieldErrors>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idKind, setIdKind] = useState<IdDocumentKind>("passport");
  const [idDocuments, setIdDocuments] = useState<MemberDocument[]>([]);
  const [incomeDocuments, setIncomeDocuments] = useState<MemberDocument[]>([]);
  const [additionalProofHost, setAdditionalProofHost] =
    useState<HTMLDivElement | null>(null);
  const [consent, setConsent] = useState<CreditConsent | null>(null);
  const [consentSigning, setConsentSigning] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [previousLandlordConfirmOpen, setPreviousLandlordConfirmOpen] =
    useState(false);
  const [pendingAfterLandlordConfirm, setPendingAfterLandlordConfirm] =
    useState<Step | null>(null);
  const [visitedOrMet, setVisitedOrMet] = useState<boolean | null>(null);
  const [selfieUploaded, setSelfieUploaded] = useState(false);
  const [selfieListFailed, setSelfieListFailed] = useState(false);
  const [selfieListChecking, setSelfieListChecking] = useState(false);
  const signedIdentityRef = useRef<string | null>(null);
  const identityVoidedRef = useRef(false);

  const inputClass =
    "mt-1 w-full rounded border border-[#e7e0d5] bg-white px-3 py-2.5 text-base text-[#292524] outline-none transition focus:border-[#3d5a45]";

  const inputClassFor = (fieldKey: string) =>
    fieldErrors[fieldKey]
      ? `${inputClass} border-[#e7a4a4] focus:border-[#b91c1c]`
      : inputClass;

  const role: InviteeRole | null =
    context?.role === "roommate" || context?.role === "guarantor"
      ? context.role
      : null;

  const steps = useMemo(
    () => (role === "guarantor" ? GUARANTOR_STEPS : ROOMMATE_STEPS),
    [role]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchInvite(token)
      .then(async (data) => {
        if (cancelled) return;
        // Invitee ID/income uploads auth via the invite link itself (mode=invite).
        // Do not reissue member upload tokens here — that revoked other sessions and
        // left browsers stuck with a cached dead token ("Invalid upload token").
        setContext(data);
        if (data.member_status === "submitted") {
          setStep("done");
          return;
        }
        if (data.role === "guarantor") {
          try {
            const docs = await listInviteDocuments(token);
            if (cancelled) return;
            const types = docs.map((doc) => doc.document_type);
            const hasSelfie = types.includes("selfie");
            setIdDocuments(docs);
            setIdKind((prev) =>
              idUploadComplete(prev, types)
                ? prev
                : inferIdKindFromDocumentTypes(types, prev)
            );
            setSelfieUploaded(hasSelfie);
            const savedVisit = data.identity_visited_or_met;
            if (typeof savedVisit === "boolean") {
              setVisitedOrMet(savedVisit);
            } else if (hasSelfie) {
              // Selfie only required when they answered No — restore that gate.
              setVisitedOrMet(false);
            }
            setSelfieListFailed(false);
          } catch {
            if (!cancelled) setSelfieListFailed(true);
          }
        }
        const names = splitInvitedName(data.invited_name);
        setForm((prev) => ({
          ...prev,
          given_name: names.given_name,
          family_name: names.family_name,
          email: data.invited_email || "",
          phone: data.invited_phone || "",
          move_in_date: data.move_in_date || "",
        }));
      })
      .catch(() => {
        if (!cancelled) setError(t(locale, "inviteExpired"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const setField = <K extends keyof InviteeFormFields>(
    key: K,
    value: InviteeFormFields[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const fieldHint = (key: string) => {
    const code = fieldErrors[key];
    if (!code) return null;
    if (code === "required") {
      return (
        <p className="mt-1 text-sm text-[#b91c1c]" role="alert">
          {t(locale, "fieldRequired")}
        </p>
      );
    }
    return (
      <p className="mt-1 text-sm text-[#b91c1c]" role="alert">
        {t(locale, VALIDATION_MESSAGE[code])}
      </p>
    );
  };

  const addressFields = () =>
    toAddressValidationInput(form, {
      requireLeaseInName: role === "roommate" && form.housing_status !== "own_home",
      requireLandlord: role === "roommate" && form.housing_status !== "own_home",
      requireGooglePick: role !== "guarantor",
    });

  const validateStep = (current: Step): boolean => {
    if (!role || !context) return false;
    const keysForStep: Record<Step, (keyof InviteeFormFields)[]> = {
      personal: ["given_name", "family_name", "date_of_birth", "email", "phone"],
      addresses: [],
      references:
        role === "guarantor" || !employmentRequiresIncome(form.employment_type)
          ? role === "guarantor"
            ? ["employer_name", "hr_name", "hr_phone", "monthly_net_income"]
            : []
          : ["employer_name", "hr_name", "hr_phone", "monthly_net_income"],
      review: [],
      done: [],
    };
    const errors: InviteeFieldErrors = {};
    for (const key of keysForStep[current]) {
      const value = form[key];
      if (value === null || value === undefined || String(value).trim() === "") {
        errors[key] = "required";
      }
    }
    if (current === "personal" && context.invited_email) {
      const email = form.email.trim().toLowerCase();
      if (email !== context.invited_email.trim().toLowerCase()) {
        errors.email = "invite_email_mismatch";
      }
    }
    if (current === "personal") {
      const phoneError = validatePhoneFormat(form.phone);
      if (phoneError) errors.phone = phoneError;
    }
    if (current === "addresses") {
      Object.assign(errors, addressFieldErrors(addressFields()));
    }
    if (current === "references" && employmentRequiresIncome(form.employment_type)) {
      if (!parseMonthlyNetIncome(form.monthly_net_income)) {
        errors.monthly_net_income = "required";
      }
      if (
        employmentAllowsAdditionalIncome(form.employment_type) &&
        form.include_additional_income
      ) {
        if (!(form.additional_income_kind || "").trim()) {
          errors.additional_income_kind = "required";
        }
        if (!parseMonthlyNetIncome(form.additional_monthly_net_income)) {
          errors.additional_monthly_net_income = "required";
        }
      }
      if (role === "guarantor") {
        const hrError = validatePhoneFormat(form.hr_phone);
        if (hrError) errors.hr_phone = hrError;
      } else {
        const hrError = validatePhoneFormat(form.hr_phone);
        if (hrError) {
          errors.hr_phone = hrError;
        } else if (form.housing_status !== "own_home") {
          const phoneError = validatePhones(form.landlord_phone, form.hr_phone);
          if (phoneError) {
            errors.hr_phone = phoneError;
          }
        }
      }
    }
    if (
      current === "references" &&
      role === "roommate" &&
      employmentRequiresGuarantor(form.employment_type) &&
      context &&
      !context.has_guarantor
    ) {
      errors.employment_type = "guarantor_required_pays";
    }
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setError(
        describeApplyFieldErrors(
          errors,
          (field) => {
            const key =
              field === "given_name"
                ? "givenName"
                : field === "family_name"
                  ? "familyName"
                  : field === "date_of_birth"
                    ? "dateOfBirth"
                    : field === "email"
                      ? "email"
                      : field === "phone"
                        ? "phone"
                        : field === "hr_phone"
                          ? "hrPhone"
                          : field === "hr_name"
                            ? "hrName"
                            : field === "employer_name"
                              ? "employerName"
                              : field === "monthly_net_income"
                                ? "monthlyNetIncome"
                                : field === "landlord_phone"
                                  ? "landlordPhone"
                                  : null;
            return key ? t(locale, key) : field.replace(/_/g, " ");
          },
          (code) => t(locale, VALIDATION_MESSAGE[code] ?? "fieldRequired")
        )
      );
      return false;
    }
    if (
      current === "references" &&
      !incomeUploadComplete(
        form.employment_type,
        incomeDocuments.map((doc) => doc.document_type),
        { requireAdditionalProof: form.include_additional_income }
      )
    ) {
      setError(
        t(
          locale,
          form.include_additional_income
            ? "incomeAdditionalProofRequired"
            : "incomeUploadRequired"
        )
      );
      return false;
    }
    if (current === "personal" && role === "guarantor") {
      if (
        !idUploadComplete(
          idKind,
          idDocuments.map((doc) => doc.document_type)
        )
      ) {
        setError(t(locale, "idUploadRequired"));
        return false;
      }
      if (visitedOrMet === null) {
        setError(t(locale, "guarantorVisitRequired"));
        return false;
      }
      if (visitedOrMet === false && !selfieUploaded) {
        setError(
          t(
            locale,
            selfieListFailed ? "guarantorSelfieCheckFailed" : "guarantorSelfieRequired"
          )
        );
        return false;
      }
    }
    return true;
  };

  const continueTo = (next: Step) => {
    if (!validateStep(step)) return;
    if (
      step === "addresses" &&
      role === "roommate" &&
      needsPreviousLandlordContactConfirm(addressFields())
    ) {
      setPendingAfterLandlordConfirm(next);
      setPreviousLandlordConfirmOpen(true);
      return;
    }
    setError(null);
    setStep(next);
  };

  const confirmNoPreviousLandlordContact = () => {
    setForm((prev) => ({
      ...prev,
      no_previous_landlord_contact: true,
      previous_landlord_name: "",
      previous_landlord_phone: "",
    }));
    setPreviousLandlordConfirmOpen(false);
    const next = pendingAfterLandlordConfirm ?? "references";
    setPendingAfterLandlordConfirm(null);
    setError(null);
    setStep(next);
  };

  const goToStep = (target: Step) => {
    if (!role) return;
    setError(null);
    const currentIdx = steps.indexOf(step);
    const targetIdx = steps.indexOf(target);
    if (targetIdx < 0) return;
    if (targetIdx > currentIdx) {
      for (let i = currentIdx; i < targetIdx; i++) {
        const stepToValidate = steps[i];
        if (!validateStep(stepToValidate)) {
          setStep(stepToValidate);
          return;
        }
        if (
          stepToValidate === "addresses" &&
          role === "roommate" &&
          needsPreviousLandlordContactConfirm(addressFields())
        ) {
          setStep("addresses");
          setPendingAfterLandlordConfirm(target);
          setPreviousLandlordConfirmOpen(true);
          return;
        }
      }
    }
    setFieldErrors({});
    setStep(target);
  };

  const handleSubmit = async () => {
    if (!role || !context) return;
    if (
      !idUploadComplete(
        idKind,
        idDocuments.map((doc) => doc.document_type)
      )
    ) {
      setError(t(locale, "idUploadRequired"));
      setStep("personal");
      return;
    }
    if (
      !incomeUploadComplete(
        form.employment_type,
        incomeDocuments.map((doc) => doc.document_type),
        { requireAdditionalProof: form.include_additional_income }
      )
    ) {
      setError(
        t(
          locale,
          form.include_additional_income
            ? "incomeAdditionalProofRequired"
            : "incomeUploadRequired"
        )
      );
      setStep("references");
      return;
    }
    const errors = inviteeFieldErrors(role, form, context.invited_email || "");
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      const key = firstInviteeErrorKey(errors);
      if (key) {
        if (["given_name", "family_name", "date_of_birth", "email", "phone"].includes(key)) {
          setStep("personal");
        } else if (
          key === "current_address" ||
          key === "lease_in_name" ||
          key.includes("address_lived") ||
          key.includes("landlord")
        ) {
          setStep("addresses");
        } else if (key.startsWith("hr") || key === "monthly_net_income") {
          setStep("references");
        }
      }
      return;
    }

    const payload = buildInviteePayload(role, form, locale, visitedOrMet);

    setSubmitting(true);
    setError(null);
    try {
      await submitInvite(token, payload);
      setStep("done");
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      if (message.includes("sign the consent")) {
        identityVoidedRef.current = true;
        setConsent({ signed: false });
        setConsentError(t(locale, "consentRequiredToSubmit"));
        return;
      }
      const mapped = mapInviteServerSubmitError(e, role, form);
      if (mapped) {
        setFieldErrors(mapped.fieldErrors);
        setError(
          Object.keys(mapped.fieldErrors).length > 0
            ? describeApplyFieldErrors(
                mapped.fieldErrors,
                (field) => field.replace(/_/g, " "),
                (code) => t(locale, VALIDATION_MESSAGE[code] ?? "fieldRequired")
              )
            : t(locale, mapped.messageKey)
        );
        setStep(mapped.step);
      } else {
        setError(formatClientFetchError(e, locale, t(locale, "error")));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const loadConsentStatus = useCallback(async () => {
    try {
      const result = await fetchInviteCreditConsent(token);
      setConsent(identityVoidedRef.current ? { signed: false } : result);
      setConsentError(null);
    } catch (err) {
      setConsentError(
        formatClientFetchError(err, locale, t(locale, "consentError"))
      );
    }
  }, [locale, token]);

  const handleConsentSign = useCallback(
    async (pngDataUrl: string) => {
      if (!role) return;
      setConsentSigning(true);
      setConsentError(null);
      try {
        const result = await signInviteCreditConsent(
          token,
          buildInviteePayload(role, form, locale, visitedOrMet),
          pngDataUrl
        );
        identityVoidedRef.current = false;
        setConsent(result);
        setConsentError(null);
      } catch (err) {
        setConsentError(
          formatClientFetchError(err, locale, t(locale, "consentError"))
        );
      } finally {
        setConsentSigning(false);
      }
    },
    [role, form, locale, token, visitedOrMet]
  );

  useEffect(() => {
    if (step === "review") void loadConsentStatus();
  }, [step, loadConsentStatus]);

  const consentIdentityKey = [
    form.given_name,
    form.family_name,
    form.date_of_birth,
    form.email,
    form.phone,
    form.current_address,
    form.current_apartment,
    form.previous_address,
    form.previous_apartment,
    form.current_address_lived_from,
    form.current_address_lived_to,
    form.previous_address_lived_from,
    form.previous_address_lived_to,
  ].join("\x1f");

  useEffect(() => {
    if (!consent?.signed) {
      signedIdentityRef.current = null;
      return;
    }
    if (signedIdentityRef.current === null) {
      signedIdentityRef.current = consentIdentityKey;
      return;
    }
    if (signedIdentityRef.current !== consentIdentityKey) {
      identityVoidedRef.current = true;
      setConsent({ signed: false });
    }
  }, [consent?.signed, consentIdentityKey]);

  const consentSatisfied = consent?.signed === true;

  if (loading) {
    return <p className="text-sm text-[#78716c]">{t(locale, "loading")}</p>;
  }

  if (error && !context) {
    return (
      <p className="rounded border border-[#e7c4c4] bg-[#fdf5f5] px-4 py-3 text-sm text-[#7f1d1d]">
        {error}
      </p>
    );
  }

  if (!context || !role) {
    return (
      <p className="text-sm text-[#78716c]">{t(locale, "inviteExpired")}</p>
    );
  }

  const title =
    role === "guarantor"
      ? t(locale, "inviteTitleGuarantor")
      : t(locale, "inviteTitleRoommate");

  const subtitle = t(locale, "inviteSubtitle")
    .replace("{primary}", context.primary_name)
    .replace("{building}", context.building_name)
    .replace("{unit}", context.unit_number);

  if (step === "done") {
    return (
      <div className="space-y-3">
        <h1 className="text-lg font-semibold text-[#292524]">
          {t(locale, "inviteSuccessTitle")}
        </h1>
        <p className="text-sm text-[#57534e]">{t(locale, "inviteSuccessBody")}</p>
        <p className="text-sm text-[#78716c]">
          {t(locale, "applicationId")}: #{context.application_id}
        </p>
      </div>
    );
  }

  const stepIndex = steps.indexOf(step);

  return (
    <div>
      <div className="sticky top-0 z-20 -mx-4 mb-6 border-b border-[#e7e0d5] bg-[#f4f1ec]/95 px-4 py-4 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-[#292524]">{title}</h1>
          <p className="mt-1 text-sm text-[#78716c]">{subtitle}</p>
          <p className="mt-1 text-sm text-[#78716c]">
            {context.building_address}
          </p>
        </div>
        <LocaleToggle locale={locale} onChange={setLocale} />
        </div>
      </div>

      <nav className="mb-6 flex flex-wrap items-center gap-1 text-xs text-[#78716c]" aria-label="Invite form steps">
        {steps.map((s, i) => (
          <span key={s} className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => goToStep(s)}
              aria-current={i === stepIndex ? "step" : undefined}
              className={`rounded px-1 py-0.5 underline-offset-2 hover:underline ${
                i === stepIndex ? "font-medium text-[#3d5a45]" : "text-[#78716c]"
              }`}
            >
              {stepLabel(locale, s)}
            </button>
            {i < steps.length - 1 ? <span aria-hidden>·</span> : null}
          </span>
        ))}
      </nav>

      {error && (
        <p className="mb-4 whitespace-pre-line rounded border border-[#e7c4c4] bg-[#fdf5f5] px-3 py-2 text-sm text-[#7f1d1d]">
          {error}
        </p>
      )}

      {step === "personal" && (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            continueTo(steps[stepIndex + 1]);
          }}
        >
          <label className="block text-sm text-[#57534e]">
            {t(locale, "givenName")}
            <input
              required
              value={form.given_name}
              onChange={(e) => setField("given_name", e.target.value)}
              className={inputClass}
            />
            {fieldHint("given_name")}
          </label>
          <label className="block text-sm text-[#57534e]">
            {t(locale, "familyName")}
            <input
              required
              value={form.family_name}
              onChange={(e) => setField("family_name", e.target.value)}
              className={inputClass}
            />
            {fieldHint("family_name")}
          </label>
          <label className="block text-sm text-[#57534e]">
            {t(locale, "dateOfBirth")}
            <input
              type="date"
              required
              max={adultMaxDateOfBirthString()}
              value={form.date_of_birth}
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) => ({ ...prev, date_of_birth: value }));
                const code = value ? validateDateOfBirth(value) : null;
                setFieldErrors((prev) => {
                  const next = { ...prev };
                  if (code) next.date_of_birth = code;
                  else delete next.date_of_birth;
                  return next;
                });
              }}
              className={inputClassFor("date_of_birth")}
            />
            <p className="mt-1 text-xs text-[#78716c]">{t(locale, "dateOfBirthHint")}</p>
            {fieldHint("date_of_birth")}
          </label>
          <label className="block text-sm text-[#57534e]">
            {t(locale, "email")}
            <input
              type="email"
              required
              readOnly={!!context.invited_email}
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              className={`${inputClass} ${context.invited_email ? "bg-[#faf8f4]" : ""}`}
            />
            {fieldHint("email")}
          </label>
          <div className="block text-sm text-[#57534e]">
            <span className="block">{t(locale, "phone")}</span>
            <PhoneField
              locale={locale}
              required
              invalid={!!fieldErrors.phone}
              value={form.phone}
              onChange={(value) => setField("phone", value)}
            />
            {fieldHint("phone")}
          </div>
          {role === "roommate" && context.move_in_date ? (
            <div className="block text-sm text-[#57534e]">
              <span className="block">{t(locale, "moveInDate")}</span>
              <p className="mt-1 rounded border border-[#e7e0d5] bg-[#faf8f4] px-3 py-2.5 text-base text-[#292524]">
                {context.move_in_date}
              </p>
            </div>
          ) : null}
          <label className="block text-sm text-[#57534e]">
            {t(locale, "facebookUrl")}
            <input
              type="url"
              value={form.facebook_url}
              onChange={(e) => setField("facebook_url", e.target.value)}
              className={inputClass}
              placeholder="https://"
            />
          </label>
          <label className="block text-sm text-[#57534e]">
            {t(locale, "linkedinUrl")}
            <input
              type="url"
              value={form.linkedin_url}
              onChange={(e) => setField("linkedin_url", e.target.value)}
              className={inputClass}
              placeholder="https://"
            />
          </label>
          <StepDocumentUpload
            mode="invite"
            locale={locale}
            inviteToken={token}
            idKind={idKind}
            onIdKindChange={setIdKind}
            onDocumentsChange={(docs) => {
              setIdDocuments(docs);
              const types = docs.map((doc) => doc.document_type);
              setIdKind((prev) =>
                idUploadComplete(prev, types)
                  ? prev
                  : inferIdKindFromDocumentTypes(types, prev)
              );
            }}
          />
          {role === "guarantor" ? (
            <GuarantorVisitQuestion
              locale={locale}
              inviteToken={token}
              idReady={idUploadComplete(
                idKind,
                idDocuments.map((doc) => doc.document_type)
              )}
              visited={visitedOrMet}
              selfieUploaded={selfieUploaded}
              onVisited={(value) => {
                setVisitedOrMet(value);
                void saveInviteIdentityVisit(token, value)
                  .then((updated) => {
                    setContext(updated);
                    if (typeof updated.identity_visited_or_met === "boolean") {
                      setVisitedOrMet(updated.identity_visited_or_met);
                    }
                  })
                  .catch(() => {
                    /* Keep local answer; final submit still sends identity_visited_or_met. */
                  });
              }}
              onSelfieUploaded={(uploaded) => {
                setSelfieUploaded(uploaded);
                if (uploaded) {
                  setSelfieListFailed(false);
                  setVisitedOrMet((prev) => (prev === null ? false : prev));
                }
              }}
            />
          ) : null}
          {role === "guarantor" && selfieListFailed && !selfieUploaded ? (
            <button
              type="button"
              className="text-sm text-[#3d5a45] underline disabled:opacity-50"
              disabled={selfieListChecking}
              onClick={() => {
                setSelfieListChecking(true);
                listInviteDocuments(token)
                  .then((docs) => {
                    setSelfieUploaded(docs.some((doc) => doc.document_type === "selfie"));
                    setSelfieListFailed(false);
                    setError(null);
                  })
                  .catch(() => {
                    setSelfieListFailed(true);
                    setError(t(locale, "guarantorSelfieCheckFailed"));
                  })
                  .finally(() => setSelfieListChecking(false));
              }}
            >
              {t(locale, selfieListChecking ? "guarantorSelfieChecking" : "guarantorSelfieRetry")}
            </button>
          ) : null}
          <button
            type="submit"
            className="rounded bg-[#3d5a45] px-4 py-2.5 text-sm font-medium text-white"
          >
            {t(locale, "continue")}
          </button>
        </form>
      )}

      {step === "addresses" && (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            continueTo(steps[stepIndex + 1]);
          }}
        >
          {role !== "guarantor" ? (
          <label className="flex items-start gap-2 text-sm text-[#292524]">
            <input
              type="checkbox"
              checked={form.address_not_in_canada}
              onChange={(e) => {
                const checked = e.target.checked;
                setForm((prev) => ({
                  ...prev,
                  address_not_in_canada: checked,
                  current_place_id: checked ? "" : prev.current_place_id,
                }));
              }}
              className="mt-1"
            />
            <span>{t(locale, "addressNotInCanada")}</span>
          </label>
          ) : (
            <p className="text-sm text-[#78716c]">
              {t(locale, "guarantorQcAddressRecommended")}
            </p>
          )}
          <AddressAutocomplete
            fieldKey="current-address"
            locale={locale}
            label={t(locale, "currentAddress")}
            value={form.current_address}
            manualOnly={role !== "guarantor" && form.address_not_in_canada}
            onChange={(address, placeId) => {
              setField("current_address", address);
              if (role === "guarantor" || !form.address_not_in_canada) {
                setField("current_place_id", placeId ?? "");
              }
            }}
            required
            inputClass={inputClassFor("current_address")}
          />
          {fieldHint("current_address")}
          {role === "guarantor" &&
          guarantorAddressOutsideQuebec(
            form.current_address,
            form.address_not_in_canada
          ) ? (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              {t(locale, "guarantorQcAddressNudge")}
            </p>
          ) : null}
          {!(role !== "guarantor" && form.address_not_in_canada) ? (
            <label className="block text-sm text-[#57534e]">
              {t(locale, "addressApartment")}
              <input
                type="text"
                value={form.current_apartment}
                onChange={(e) => setField("current_apartment", e.target.value)}
                className={inputClass}
                autoComplete="address-line2"
              />
              <span className="mt-1 block text-xs text-[#78716c]">
                {t(locale, "addressApartmentHint")}
              </span>
            </label>
          ) : null}
          <AddressLivedDates
            locale={locale}
            prefix="current"
            livedFrom={form.current_address_lived_from}
            livedTo={form.current_address_lived_to}
            stillLivingHere={form.still_at_current_address}
            onLivedFromChange={(value) => setField("current_address_lived_from", value)}
            onLivedToChange={(value) => setField("current_address_lived_to", value)}
            onStillLivingChange={(checked) => {
              setForm((prev) => ({
                ...prev,
                still_at_current_address: checked,
                current_address_lived_to: checked ? "" : prev.current_address_lived_to,
              }));
            }}
            inputClassFor={inputClassFor}
            fieldHint={fieldHint}
          />
          {role === "roommate" && (
            <fieldset>
              <legend className="text-sm text-[#57534e]">
                {t(locale, "housingStatus")}
              </legend>
              <div className="mt-2 flex flex-col gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="housing_status"
                    checked={form.housing_status === "renting"}
                    onChange={() => setField("housing_status", "renting")}
                  />
                  {t(locale, "housingRenting")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="housing_status"
                    checked={form.housing_status === "own_home"}
                    onChange={() => {
                      setForm((prev) => ({
                        ...prev,
                        housing_status: "own_home",
                        lease_in_name: null,
                        landlord_name: "",
                        landlord_phone: "",
                        previous_landlord_name: "",
                        previous_landlord_phone: "",
                        no_previous_landlord_contact: false,
                      }));
                    }}
                  />
                  {t(locale, "housingOwnHome")}
                </label>
              </div>
              {form.housing_status === "own_home" ? (
                <p className="mt-2 text-xs text-[#a8a29e]">
                  {t(locale, "housingOwnHomeHint")}
                </p>
              ) : null}
            </fieldset>
          )}
          {role === "roommate" && form.housing_status === "renting" && (
            <>
              <label className="block text-sm text-[#57534e]">
                {t(locale, "landlordName")}
                <input
                  required
                  value={form.landlord_name}
                  onChange={(e) => setField("landlord_name", e.target.value)}
                  className={inputClassFor("landlord_name")}
                />
                {fieldHint("landlord_name")}
              </label>
              <div className="block text-sm text-[#57534e]">
                <span className="block">{t(locale, "landlordPhone")}</span>
                <PhoneField
                  locale={locale}
                  required
                  invalid={!!fieldErrors.landlord_phone}
                  value={form.landlord_phone}
                  onChange={(value) => setField("landlord_phone", value)}
                />
                {fieldHint("landlord_phone")}
              </div>
            </>
          )}
          {role === "roommate" && form.housing_status === "renting" && (
            <fieldset>
              <legend className="text-sm text-[#57534e]">
                {t(locale, "leaseInName")}
              </legend>
              <div className="mt-2 flex gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    required
                    checked={form.lease_in_name === true}
                    onChange={() => setField("lease_in_name", true)}
                  />
                  {t(locale, "yes")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    checked={form.lease_in_name === false}
                    onChange={() => setField("lease_in_name", false)}
                  />
                  {t(locale, "no")}
                </label>
              </div>
              <p className="mt-2 text-xs text-[#a8a29e]">
                {t(locale, "leaseInNameHint")}
              </p>
              {fieldHint("lease_in_name")}
            </fieldset>
          )}
          <div id="apply-field-previous_address">
          <AddressAutocomplete
            fieldKey="previous-address"
            locale={locale}
            label={t(locale, "previousAddress")}
            value={form.previous_address}
            onChange={(address, placeId) => {
              setField("previous_address", address);
              if (!address.trim()) {
                setForm((prev) => ({
                  ...prev,
                  previous_address_lived_from: "",
                  previous_address_lived_to: "",
                  previous_landlord_name: "",
                  previous_landlord_phone: "",
                  previous_place_id: "",
                  no_previous_landlord_contact: false,
                }));
              } else {
                setField("previous_place_id", placeId ?? "");
              }
            }}
            inputClass={inputClassFor("previous_address")}
          />
          {fieldHint("previous_address")}
          </div>
          {form.previous_address.trim() ? (
            <label className="block text-sm text-[#57534e]">
              {t(locale, "addressApartment")}
              <input
                type="text"
                value={form.previous_apartment}
                onChange={(e) => setField("previous_apartment", e.target.value)}
                className={inputClass}
                autoComplete="address-line2"
              />
            </label>
          ) : null}
          {form.previous_address.trim() ? (
            <AddressLivedDates
              locale={locale}
              prefix="previous"
              livedFrom={form.previous_address_lived_from}
              livedTo={form.previous_address_lived_to}
              onLivedFromChange={(value) =>
                setField("previous_address_lived_from", value)
              }
              onLivedToChange={(value) =>
                setField("previous_address_lived_to", value)
              }
              inputClassFor={inputClassFor}
              fieldHint={fieldHint}
            />
          ) : null}
          {role === "roommate" &&
          form.housing_status === "renting" &&
          form.previous_address.trim() ? (
            <>
              {form.no_previous_landlord_contact ? (
                <p className="rounded border border-[#e7e0d5] bg-[#fffef9] px-3 py-2 text-sm text-[#57534e]">
                  {t(locale, "previousLandlordNoneNoted")}
                </p>
              ) : null}
              <label className="block text-sm text-[#57534e]">
                {t(locale, "previousLandlordName")}
                <input
                  value={form.previous_landlord_name}
                  onChange={(e) => {
                    setForm((prev) => ({
                      ...prev,
                      previous_landlord_name: e.target.value,
                      no_previous_landlord_contact: false,
                    }));
                    setFieldErrors((prev) => {
                      if (!("previous_landlord_name" in prev)) return prev;
                      const next = { ...prev };
                      delete next.previous_landlord_name;
                      return next;
                    });
                  }}
                  className={inputClassFor("previous_landlord_name")}
                />
                {fieldHint("previous_landlord_name")}
              </label>
              <div className="block text-sm text-[#57534e]">
                <span className="block">{t(locale, "previousLandlordPhone")}</span>
                <PhoneField
                  locale={locale}
                  invalid={!!fieldErrors.previous_landlord_phone}
                  value={form.previous_landlord_phone}
                  onChange={(value) => {
                    setForm((prev) => ({
                      ...prev,
                      previous_landlord_phone: value,
                      no_previous_landlord_contact: false,
                    }));
                    setFieldErrors((prev) => {
                      if (!("previous_landlord_phone" in prev)) return prev;
                      const next = { ...prev };
                      delete next.previous_landlord_phone;
                      return next;
                    });
                  }}
                />
                {fieldHint("previous_landlord_phone")}
              </div>
            </>
          ) : null}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep(steps[stepIndex - 1])}
              className="text-sm text-[#57534e] underline-offset-2 hover:underline"
            >
              {t(locale, "previousStep")}
            </button>
            <button
              type="submit"
              className="rounded bg-[#3d5a45] px-4 py-2.5 text-sm font-medium text-white"
            >
              {t(locale, "continue")}
            </button>
          </div>
        </form>
      )}

      {step === "references" && (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            continueTo(steps[stepIndex + 1]);
          }}
        >
          <h2 className="text-base font-medium text-[#292524]">{t(locale, "references")}</h2>
          <p className="text-sm text-[#78716c]">
            {t(
              locale,
              employmentRequiresIncome(form.employment_type)
                ? "referencesNote"
                : "referencesNoteNoIncome"
            )}
          </p>
          <StepIncomeUpload
            mode="invite"
            locale={locale}
            inviteToken={token}
            employmentType={form.employment_type}
            householdHasGuarantor={
              role === "roommate" ? Boolean(context?.has_guarantor) : null
            }
            requireAdditionalProof={form.include_additional_income}
            additionalProofHost={
              form.include_additional_income ? additionalProofHost : null
            }
            onEmploymentTypeChange={(type) => {
              setForm((prev) => ({
                ...prev,
                employment_type: type,
                ...(employmentAllowsAdditionalIncome(type)
                  ? {}
                  : {
                      include_additional_income: false,
                      additional_income_kind: "",
                      additional_monthly_net_income: "",
                    }),
              }));
            }}
            onDocumentsChange={setIncomeDocuments}
            showNoIncomeOption={role === "roommate"}
            showGuarantorPaysOption={role === "roommate"}
          />
          {employmentRequiresIncome(form.employment_type) && (
          <>
          <label className="block text-sm text-[#57534e]">
            {t(
              locale,
              employmentAllowsAdditionalIncome(form.employment_type)
                ? "monthlyNetIncomeFromJob"
                : "monthlyNetIncome"
            )}
            <span className="mt-0.5 block text-xs text-[#a8a29e]">
              {t(locale, "monthlyNetIncomeCad")}
            </span>
            <div className="relative mt-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#78716c]">
                $
              </span>
              <input
                type="text"
                inputMode="decimal"
                required
                value={form.monthly_net_income}
                onChange={(e) => setField("monthly_net_income", e.target.value)}
                className={`${inputClassFor("monthly_net_income")} pl-7`}
                placeholder="3,500"
              />
            </div>
            {fieldHint("monthly_net_income")}
          </label>
          {employmentAllowsAdditionalIncome(form.employment_type) ? (
            <div className="space-y-3 rounded border border-[#e7e0d5] bg-[#fffef9] px-3 py-3">
              <label className="flex items-start gap-2 text-sm text-[#292524]">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={form.include_additional_income}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setForm((prev) => ({
                      ...prev,
                      include_additional_income: checked,
                      ...(checked
                        ? {
                            additional_income_kind:
                              prev.additional_income_kind || "government_benefits",
                          }
                        : {
                            additional_income_kind: "",
                            additional_monthly_net_income: "",
                          }),
                    }));
                  }}
                />
                <span>
                  {t(locale, "additionalIncomeToggle")}
                  <span className="mt-0.5 block text-xs text-[#a8a29e]">
                    {t(locale, "additionalIncomeHint")}
                  </span>
                </span>
              </label>
              {form.include_additional_income ? (
                <>
                  <label className="block text-sm text-[#57534e]">
                    {t(locale, "additionalIncomeKind")}
                    <select
                      required
                      value={form.additional_income_kind || "government_benefits"}
                      onChange={(e) =>
                        setField(
                          "additional_income_kind",
                          e.target.value as AdditionalIncomeKind
                        )
                      }
                      className={inputClassFor("additional_income_kind")}
                    >
                      <option value="government_benefits">
                        {t(locale, "additionalIncomeGovernment")}
                      </option>
                      <option value="other">
                        {t(locale, "additionalIncomeOther")}
                      </option>
                    </select>
                    {fieldHint("additional_income_kind")}
                  </label>
                  <label className="block text-sm text-[#57534e]">
                    {t(locale, "additionalMonthlyNetIncome")}
                    <span className="mt-0.5 block text-xs text-[#a8a29e]">
                      {t(locale, "monthlyNetIncomeCad")}
                    </span>
                    <div className="relative mt-1">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#78716c]">
                        $
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        required
                        value={form.additional_monthly_net_income}
                        onChange={(e) =>
                          setField("additional_monthly_net_income", e.target.value)
                        }
                        className={`${inputClassFor("additional_monthly_net_income")} pl-7`}
                        placeholder="650"
                      />
                    </div>
                    {fieldHint("additional_monthly_net_income")}
                  </label>
                  <div ref={setAdditionalProofHost} />
                </>
              ) : null}
            </div>
          ) : null}
          <h3 className="pt-2 text-sm font-medium text-[#292524]">
            {t(locale, "incomeReferencesHeading")}
          </h3>
          <label className="block text-sm text-[#57534e]">
            {t(locale, "employerName")}
            <input
              required
              value={form.employer_name}
              onChange={(e) => setField("employer_name", e.target.value)}
              className={inputClassFor("employer_name")}
            />
            {fieldHint("employer_name")}
          </label>
          <label className="block text-sm text-[#57534e]">
            {t(locale, "hrName")}
            <input
              required
              value={form.hr_name}
              onChange={(e) => setField("hr_name", e.target.value)}
              className={inputClass}
            />
            {fieldHint("hr_name")}
          </label>
          <div className="block text-sm text-[#57534e]">
            <span className="block">{t(locale, "hrPhone")}</span>
            <PhoneField
              locale={locale}
              required
              invalid={!!fieldErrors.hr_phone}
              value={form.hr_phone}
              onChange={(value) => setField("hr_phone", value)}
            />
            {fieldHint("hr_phone")}
          </div>
          </>
          )}
          {role === "roommate" && (
            <label className="block text-sm text-[#57534e]">
              {t(locale, "referralSource")}
              <textarea
                value={form.referral_source}
                onChange={(e) => setField("referral_source", e.target.value)}
                rows={3}
                className={inputClass}
              />
            </label>
          )}
          <div className="flex gap-3">
            <button type="button" onClick={() => setStep(steps[stepIndex - 1])} className="text-sm text-[#57534e] underline-offset-2 hover:underline">
              {t(locale, "previousStep")}
            </button>
            <button type="submit" className="rounded bg-[#3d5a45] px-4 py-2.5 text-sm font-medium text-white">
              {t(locale, "continue")}
            </button>
          </div>
        </form>
      )}

      {step === "review" && (
        <div className="space-y-4">
          <p className="text-sm text-[#57534e]">{t(locale, "reviewNote")}</p>
          <dl className="space-y-2 text-sm text-[#292524]">
            <div>
              <dt className="text-xs uppercase text-[#a8a29e]">{t(locale, "givenName")}</dt>
              <dd>{form.given_name} {form.family_name}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-[#a8a29e]">{t(locale, "email")}</dt>
              <dd>{form.email}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-[#a8a29e]">{t(locale, "currentAddress")}</dt>
              <dd>{form.current_address}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-[#a8a29e]">{t(locale, "addressLivedHere")}</dt>
              <dd>
                {formatAddressDateRange(
                  locale,
                  form.current_address_lived_from,
                  form.still_at_current_address ? null : form.current_address_lived_to
                )}
              </dd>
            </div>
            {role === "roommate" && (
              <div>
                <dt className="text-xs uppercase text-[#a8a29e]">{t(locale, "housingStatus")}</dt>
                <dd>
                  {form.housing_status === "own_home"
                    ? t(locale, "housingOwnHome")
                    : t(locale, "housingRenting")}
                </dd>
              </div>
            )}
            {role === "roommate" && form.housing_status === "renting" && (
              <>
                <div>
                  <dt className="text-xs uppercase text-[#a8a29e]">{t(locale, "landlordName")}</dt>
                  <dd>{form.landlord_name}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase text-[#a8a29e]">{t(locale, "landlordPhone")}</dt>
                  <dd>{form.landlord_phone}</dd>
                </div>
              </>
            )}
            {role === "roommate" && context.move_in_date && (
              <div>
                <dt className="text-xs uppercase text-[#a8a29e]">{t(locale, "moveInDate")}</dt>
                <dd>{context.move_in_date}</dd>
              </div>
            )}
            {role === "roommate" && form.housing_status === "renting" && (
              <div>
                <dt className="text-xs uppercase text-[#a8a29e]">{t(locale, "leaseInName")}</dt>
                <dd>
                  {form.lease_in_name ? t(locale, "yes") : t(locale, "no")}
                </dd>
              </div>
            )}
            {form.previous_address.trim() && (
              <>
                <div>
                  <dt className="text-xs uppercase text-[#a8a29e]">{t(locale, "previousAddress")}</dt>
                  <dd>{form.previous_address}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase text-[#a8a29e]">{t(locale, "addressLivedHere")}</dt>
                  <dd>
                    {formatAddressDateRange(
                      locale,
                      form.previous_address_lived_from,
                      form.previous_address_lived_to
                    )}
                  </dd>
                </div>
                {role === "roommate" &&
                  form.housing_status === "renting" &&
                  (form.no_previous_landlord_contact ? (
                    <div>
                      <dt className="text-xs uppercase text-[#a8a29e]">
                        {t(locale, "previousLandlordName")}
                      </dt>
                      <dd>{t(locale, "previousLandlordNoneNoted")}</dd>
                    </div>
                  ) : (
                    <>
                      <div>
                        <dt className="text-xs uppercase text-[#a8a29e]">
                          {t(locale, "previousLandlordName")}
                        </dt>
                        <dd>{form.previous_landlord_name}</dd>
                      </div>
                      <div>
                        <dt className="text-xs uppercase text-[#a8a29e]">
                          {t(locale, "previousLandlordPhone")}
                        </dt>
                        <dd>{form.previous_landlord_phone}</dd>
                      </div>
                    </>
                  ))}
              </>
            )}
          </dl>
          <CreditConsentSection
            locale={locale}
            signed={consent?.signed === true}
            signing={consentSigning}
            error={consentError}
            onSign={(png) => void handleConsentSign(png)}
          />
          {error && (
            <p
              className="mb-4 whitespace-pre-line rounded border border-[#e7c4c4] bg-[#fdf5f5] px-3 py-2 text-sm text-[#7f1d1d]"
              role="alert"
            >
              {error}
            </p>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep(steps[stepIndex - 1])}
              className="text-sm text-[#57534e] underline-offset-2 hover:underline"
            >
              {t(locale, "previousStep")}
            </button>
            <button
              type="button"
              disabled={submitting || !consentSatisfied}
              onClick={handleSubmit}
              className="rounded bg-[#3d5a45] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
            >
              {submitting ? t(locale, "loading") : t(locale, "submit")}
            </button>
          </div>
          {!consentSatisfied && !consentError ? (
            <p className="text-xs text-[#78716c]">
              {t(locale, "consentRequiredToSubmit")}
            </p>
          ) : null}
        </div>
      )}

      {previousLandlordConfirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-previous-landlord-confirm-title"
        >
          <div className="w-full max-w-md rounded-lg border border-[#e7e0d5] bg-white p-5 shadow-lg">
            <h3
              id="invite-previous-landlord-confirm-title"
              className="text-base font-medium text-[#292524]"
            >
              {t(locale, "previousLandlordMissingTitle")}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#57534e]">
              {t(locale, "previousLandlordMissingBody")}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={confirmNoPreviousLandlordContact}
                className="w-full rounded bg-[#3d5a45] py-3 text-sm font-medium text-white transition hover:bg-[#334d3a]"
              >
                {t(locale, "previousLandlordContinueNone")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviousLandlordConfirmOpen(false);
                  setPendingAfterLandlordConfirm(null);
                }}
                className="w-full rounded border border-[#e7e0d5] py-3 text-sm font-medium text-[#292524] transition hover:bg-[#faf8f4]"
              >
                {t(locale, "previousLandlordGoBack")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
