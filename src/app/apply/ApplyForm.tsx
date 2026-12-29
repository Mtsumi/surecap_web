"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import AddressAutocomplete from "./AddressAutocomplete";
import AddressLivedDates from "./AddressLivedDates";
import CreditConsentSection from "./CreditConsentSection";
import PhoneField from "./PhoneField";
import StepDocumentUpload from "./StepDocumentUpload";
import StepIncomeUpload from "./StepIncomeUpload";
import {
  ApiError,
  type ApplicationEditSession,
  ApplicationSubmit,
  Building,
  type CreditConsent,
  GuarantorContact,
  MemberDocument,
  RoommateContact,
  Unit,
  createApplicationDraft,
  fetchBuildings,
  fetchCreditConsent,
  fetchUnits,
  signCreditConsent,
  submitApplicationById,
  updateApplication,
} from "@/lib/api";
import { formatClientFetchError } from "@/lib/clientFetchError";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/publicContact";
import {
  addressDatePayload,
  formatAddressDateRange,
  toAddressValidationInput,
} from "@/lib/addressFormUtils";
import {
  clearApplyProgress,
  DraftSession,
  loadApplyProgress,
  loadLatestApplyProgress,
  saveApplyProgress,
} from "@/lib/applyStorage";
import { buildingLabel } from "@/lib/buildingLabel";
import { applicationToFormFields, clearEmptiedFields } from "@/lib/applicationEdit";
import {
  IdDocumentKind,
  idUploadComplete,
  inferIdKindFromDocumentTypes,
} from "@/lib/documentUpload";
import {
  AdditionalIncomeKind,
  EmploymentType,
  employmentAllowsAdditionalIncome,
  employmentRequiresGuarantor,
  employmentRequiresIncome,
  employmentSkipsIncomeReferences,
  employmentTypeMessageKey,
  incomeUploadComplete,
  parseMonthlyNetIncome,
  formatMonthlyNetIncome,
} from "@/lib/incomeUpload";
import { Locale, type MessageKey, t } from "@/lib/i18n";
import { useSyncedLocale } from "@/lib/useSyncedLocale";
import LocaleToggle from "@/components/LocaleToggle";
import ParkingCards from "@/components/ParkingCards";
import {
  ApplyFieldErrors,
  ApplyValidationCode,
  findFirstValidationIssue,
  firstFieldErrorKey,
  housingFieldErrors,
  isImmediateAvailability,
  moveInValidationCode,
  parseUnitAvailableDate,
  unitEarliestMoveIn,
  otherEmailsForGuarantor,
  otherEmailsForPrimary,
  otherEmailsForRoommate,
  personalFieldErrors,
  incomeFieldErrors,
  addressFieldErrors,
  describeApplyFieldErrors,
  needsPreviousLandlordContactConfirm,
  validateEmailUniqueness,
  validatePhones,
  validatePhoneFormat,
  adultMaxDateOfBirthString,
  validateDateOfBirth,
} from "@/lib/applyValidation";
import { mapSubmitError } from "@/lib/serverSubmitErrors";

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
  guarantor_required_pays: "guarantorRequiredPaysHint",
  invite_email_mismatch: "validationInviteEmailMismatch",
};

const FIELD_LABEL_KEY: Record<string, MessageKey> = {
  given_name: "givenName",
  family_name: "familyName",
  date_of_birth: "dateOfBirth",
  email: "email",
  phone: "phone",
  current_address: "currentAddress",
  previous_address: "previousAddress",
  move_in_date: "moveInDate",
  landlord_name: "landlordName",
  landlord_phone: "landlordPhone",
  previous_landlord_name: "previousLandlordName",
  previous_landlord_phone: "previousLandlordPhone",
  employer_name: "employerName",
  hr_name: "hrName",
  hr_phone: "hrPhone",
  monthly_net_income: "monthlyNetIncome",
  guarantor_name: "guarantorName",
  guarantor_email: "email",
  guarantor_phone: "guarantorPhone",
};

type Step =
  | "building"
  | "unit"
  | "contact"
  | "documents"
  | "personal"
  | "addresses"
  | "housing"
  | "references"
  | "other"
  | "review"
  | "done";

const FORM_STEPS: Step[] = [
  "contact",
  "documents",
  "personal",
  "addresses",
  "housing",
  "references",
  "other",
  "review",
];

type FormFields = {
  given_name: string;
  family_name: string;
  date_of_birth: string;
  email: string;
  phone: string;
  current_address: string;
  current_apartment: string;
  current_place_id: string;
  address_not_in_canada: boolean;
  previous_address: string;
  previous_apartment: string;
  previous_place_id: string;
  current_address_lived_from: string;
  current_address_lived_to: string;
  still_at_current_address: boolean;
  previous_address_lived_from: string;
  previous_address_lived_to: string;
  housing_status: "renting" | "own_home";
  lease_in_name: boolean | null;
  move_in_date: string;
  renting_with_others: boolean | null;
  landlord_name: string;
  landlord_phone: string;
  previous_landlord_name: string;
  previous_landlord_phone: string;
  no_previous_landlord_contact: boolean;
  hr_name: string;
  employer_name: string;
  hr_phone: string;
  employment_type: EmploymentType;
  monthly_net_income: string;
  include_additional_income: boolean;
  additional_income_kind: AdditionalIncomeKind | "";
  additional_monthly_net_income: string;
  referral_source: string;
  facebook_url: string;
  linkedin_url: string;
};

const emptyForm: FormFields = {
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
  renting_with_others: null,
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

function formatRent(rent: number | null, locale: Locale): string | null {
  if (rent == null) return null;
  const amount = Math.round(rent).toLocaleString(
    locale === "fr" ? "fr-CA" : "en-CA"
  );
  return locale === "fr"
    ? `${amount} $${t(locale, "perMonth")}`
    : `$${amount}${t(locale, "perMonth")}`;
}

function stepLabel(step: Step, locale: Locale): string {
  const map: Partial<Record<Step, MessageKey>> = {
    building: "stepBuilding",
    unit: "stepUnit",
    contact: "stepContact",
    documents: "stepDocuments",
    personal: "stepPersonal",
    addresses: "stepAddresses",
    housing: "stepHousing",
    references: "stepReferences",
    other: "stepOther",
    review: "stepReview",
  };
  const key = map[step];
  return key ? t(locale, key) : "";
}

const MAX_ROOMMATES = 5;

/** Survives React Strict Mode remounts so resume only runs once per page load. */
let didAttemptDraftResume = false;

function formPayload(
  fields: FormFields,
  roommates: RoommateContact[],
  guarantor: GuarantorContact | null
): Omit<ApplicationSubmit, "unit_id"> {
  const payload = {
    given_name: fields.given_name.trim(),
    family_name: fields.family_name.trim(),
    date_of_birth: fields.date_of_birth,
    email: fields.email.trim(),
    phone: fields.phone.trim(),
    current_address: fields.current_address.trim(),
    current_apartment: fields.current_apartment.trim() || undefined,
    current_place_id: fields.address_not_in_canada
      ? undefined
      : fields.current_place_id || undefined,
    address_not_in_canada: fields.address_not_in_canada,
    previous_address: fields.previous_address.trim() || undefined,
    previous_apartment: fields.previous_apartment.trim() || undefined,
    previous_place_id: fields.previous_place_id || undefined,
    ...addressDatePayload(fields),
    housing_status: fields.housing_status,
    lease_in_name:
      fields.housing_status === "own_home"
        ? false
        : (fields.lease_in_name ?? undefined),
    move_in_date: fields.move_in_date,
    renting_with_others: fields.renting_with_others ?? undefined,
    landlord_name:
      fields.housing_status === "own_home"
        ? null
        : fields.landlord_name.trim() || undefined,
    landlord_phone:
      fields.housing_status === "own_home"
        ? null
        : fields.landlord_phone.trim() || undefined,
    previous_landlord_name:
      fields.housing_status === "own_home" ||
      !fields.previous_address.trim() ||
      fields.no_previous_landlord_contact
        ? null
        : fields.previous_landlord_name.trim() || null,
    previous_landlord_phone:
      fields.housing_status === "own_home" ||
      !fields.previous_address.trim() ||
      fields.no_previous_landlord_contact
        ? null
        : fields.previous_landlord_phone.trim() || null,
    no_previous_landlord_contact:
      fields.housing_status === "own_home" || !fields.previous_address.trim()
        ? false
        : Boolean(fields.no_previous_landlord_contact),
    hr_name: employmentSkipsIncomeReferences(fields.employment_type)
      ? undefined
      : fields.hr_name.trim(),
    employer_name: employmentSkipsIncomeReferences(fields.employment_type)
      ? undefined
      : fields.employer_name.trim() || undefined,
    hr_phone: employmentSkipsIncomeReferences(fields.employment_type)
      ? undefined
      : fields.hr_phone.trim(),
    employment_type: fields.employment_type,
    monthly_net_income: employmentSkipsIncomeReferences(fields.employment_type)
      ? 0
      : parseMonthlyNetIncome(fields.monthly_net_income) ?? 0,
    additional_income_kind:
      employmentAllowsAdditionalIncome(fields.employment_type) &&
      fields.include_additional_income &&
      fields.additional_income_kind
        ? fields.additional_income_kind
        : null,
    additional_monthly_net_income:
      employmentAllowsAdditionalIncome(fields.employment_type) &&
      fields.include_additional_income
        ? parseMonthlyNetIncome(fields.additional_monthly_net_income)
        : null,
    referral_source: fields.referral_source.trim(),
    facebook_url: fields.facebook_url.trim() || undefined,
    linkedin_url: fields.linkedin_url.trim() || undefined,
    roommates: fields.renting_with_others
      ? roommates
          .map((r) => ({ name: r.name.trim(), email: r.email.trim() }))
          .filter((r) => r.name && r.email)
      : [],
    guarantor: guarantor
      ? {
          name: guarantor.name.trim(),
          email: guarantor.email.trim(),
          phone: guarantor.phone.trim(),
        }
      : null,
  } satisfies Omit<ApplicationSubmit, "unit_id">;
  return payload;
}

function isFormStep(value: string): value is (typeof FORM_STEPS)[number] {
  return (FORM_STEPS as string[]).includes(value);
}

/** A submitted application the applicant reopened from their edit link. */
export type ApplyEditSeed = {
  session: ApplicationEditSession;
  documents: MemberDocument[];
};

export default function ApplyForm({ edit }: { edit?: ApplyEditSeed } = {}) {
  const searchParams = useSearchParams();
  const { locale, setLocale } = useSyncedLocale();
  const [step, setStep] = useState<Step>("building");
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [selectedBuilding, setSelectedBuilding] = useState<Building | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [submittedApplicationId, setSubmittedApplicationId] = useState<number | null>(null);
  const [draftSession, setDraftSession] = useState<DraftSession | null>(null);
  const [idKind, setIdKind] = useState<IdDocumentKind>("passport");
  const [idDocuments, setIdDocuments] = useState<MemberDocument[]>([]);
  const [incomeDocuments, setIncomeDocuments] = useState<MemberDocument[]>([]);
  const [additionalProofHost, setAdditionalProofHost] =
    useState<HTMLDivElement | null>(null);
  const [form, setForm] = useState<FormFields>(emptyForm);
  const [roommates, setRoommates] = useState<RoommateContact[]>([
    { name: "", email: "" },
  ]);
  const [includeGuarantor, setIncludeGuarantor] = useState(false);
  const [guarantor, setGuarantor] = useState<GuarantorContact>({
    name: "",
    email: "",
    phone: "",
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStep, setErrorStep] = useState<(typeof FORM_STEPS)[number] | null>(
    null
  );
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<string, ApplyValidationCode>>
  >({});
  const [showDraftBanner, setShowDraftBanner] = useState(false);
  const [previousLandlordConfirmOpen, setPreviousLandlordConfirmOpen] =
    useState(false);
  const [pendingAfterLandlordConfirm, setPendingAfterLandlordConfirm] =
    useState<Step | null>(null);
  const [consent, setConsent] = useState<CreditConsent | null>(null);
  const [consentSigning, setConsentSigning] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  // Keep latest values for flush on app-switch (Android often freezes before debounced save).
  const formRef = useRef(form);
  const roommatesRef = useRef(roommates);
  const guarantorRef = useRef(guarantor);
  const includeGuarantorRef = useRef(includeGuarantor);
  const draftSessionRef = useRef(draftSession);
  const idKindRef = useRef(idKind);
  const stepRef = useRef(step);
  const selectedUnitRef = useRef(selectedUnit);
  const selectedBuildingRef = useRef(selectedBuilding);
  const handleSelectUnitRef = useRef<(u: Unit) => Promise<void>>(async () => {});
  const didPreselectUnitRef = useRef(false);
  formRef.current = form;
  roommatesRef.current = roommates;
  guarantorRef.current = guarantor;
  includeGuarantorRef.current =
    includeGuarantor || employmentRequiresGuarantor(form.employment_type);
  draftSessionRef.current = draftSession;
  idKindRef.current = idKind;
  stepRef.current = step;
  selectedUnitRef.current = selectedUnit;
  selectedBuildingRef.current = selectedBuilding;

  const inputClass =
    "mt-1 w-full rounded border border-[#e7e0d5] bg-white px-3 py-2.5 text-base text-[#292524] outline-none transition focus:border-[#3d5a45]";

  const inputClassFor = (fieldKey: string) =>
    fieldErrors[fieldKey]
      ? `${inputClass} border-[#e7a4a4] focus:border-[#b91c1c]`
      : inputClass;

  const clearFieldError = (fieldKey: string) => {
    setFieldErrors((prev) => {
      if (!(fieldKey in prev)) return prev;
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });
  };

  const setFieldValidation = (fieldKey: string, code: ApplyValidationCode | null) => {
    if (code) {
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: code }));
    } else {
      clearFieldError(fieldKey);
    }
  };

  const fieldHint = (fieldKey: string) => {
    const code = fieldErrors[fieldKey];
    if (!code) return null;
    return (
      <p className="mt-1 text-sm text-[#b91c1c]" role="alert">
        {t(locale, VALIDATION_MESSAGE[code])}
      </p>
    );
  };

  const scrollToField = (fieldKey: string) => {
    requestAnimationFrame(() => {
      document.getElementById(`apply-field-${fieldKey}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    });
  };

  const applyFieldErrors = (errors: ApplyFieldErrors) => {
    setFieldErrors(errors);
  };

  const fieldErrorBanner = (errors: ApplyFieldErrors) =>
    describeApplyFieldErrors(
      errors,
      (field) => {
        const key = FIELD_LABEL_KEY[field];
        return key ? t(locale, key) : field.replace(/_/g, " ");
      },
      (code) => t(locale, VALIDATION_MESSAGE[code])
    );

  const blockWithFieldErrors = (errors: ApplyFieldErrors) => {
    if (Object.keys(errors).length === 0) return false;
    applyFieldErrors(errors);
    setError(fieldErrorBanner(errors));
    const key = firstFieldErrorKey(errors);
    if (key) scrollToField(key);
    return true;
  };

  const applyMappedSubmitError = (err: unknown, input = validationInput()) => {
    const mapped = mapSubmitError(err, input);
    if (!mapped) return null;
    applyFieldErrors(mapped.fieldErrors);
    setError(
      Object.keys(mapped.fieldErrors).length > 0
        ? fieldErrorBanner(mapped.fieldErrors)
        : t(locale, mapped.messageKey)
    );
    setErrorStep(mapped.step);
    const key = firstFieldErrorKey(mapped.fieldErrors);
    if (key) scrollToField(key);
    return mapped;
  };

  const syncPhoneValidation = (landlordPhone: string, hrPhone: string) => {
    const code = validatePhones(landlordPhone, hrPhone);
    setFieldValidation("landlord_phone", code);
    setFieldValidation("hr_phone", code);
  };

  const StepAlert = () =>
    error ? (
      <div
        className="whitespace-pre-line rounded border border-[#e7c4c4] bg-[#fdf5f5] px-4 py-3 text-sm text-[#7f1d1d]"
        role="alert"
      >
        {error}
      </div>
    ) : null;

  const preselectBuildingId = searchParams.get("building");
  const preselectUnitId = searchParams.get("unit");

  const loadBuildings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBuildings();
      setBuildings(data);
      if (preselectBuildingId) {
        const b = data.find((x) => x.id === Number(preselectBuildingId));
        if (b) {
          setSelectedBuilding(b);
          setStep("unit");
        }
      }
    } catch (e) {
      setError(formatClientFetchError(e, locale, t(locale, "error")));
    } finally {
      setLoading(false);
    }
    // Locale only used for fallback error copy — do not refetch on language toggle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectBuildingId]);

  useEffect(() => {
    if (edit) return;
    loadBuildings();
  }, [loadBuildings, edit]);

  // Edit link: fill the form from the saved application instead of picking a unit.
  useEffect(() => {
    if (!edit) return;
    const { application, building, unit } = edit.session;
    if (!application.primary_member_id || !application.upload_token) return;
    const inProgress = loadApplyProgress(unit.id);
    // Same edit, reloaded page: keep what was typed on this device since.
    const local =
      inProgress?.draftSession?.applicationId === application.id ? inProgress : null;
    setSelectedBuilding(building);
    setSelectedUnit(unit);
    setDraftSession({
      applicationId: application.id,
      memberId: application.primary_member_id,
      uploadToken: application.upload_token,
    });
    setForm({
      ...emptyForm,
      ...((local?.form ?? applicationToFormFields(application)) as FormFields),
    });
    const contacts = local?.roommates ?? edit.session.roommates;
    setRoommates(contacts.length ? contacts : [{ name: "", email: "" }]);
    setIncludeGuarantor(local ? local.includeGuarantor : edit.session.guarantor !== null);
    setGuarantor(
      local?.guarantor ?? edit.session.guarantor ?? { name: "", email: "", phone: "" }
    );
    setIdKind(inferIdKindFromDocumentTypes(edit.documents.map((d) => d.document_type)));
    setIdDocuments(edit.documents);
    setIncomeDocuments(edit.documents);
    setStep("contact");
    setLoading(false);
  }, [edit]);

  useEffect(() => {
    if (edit || !selectedBuilding) return;
    setLoading(true);
    setUnits([]);
    fetchUnits(selectedBuilding.id)
      .then(setUnits)
      .catch((e) =>
        setError(formatClientFetchError(e, locale, t(locale, "error")))
      )
      .finally(() => setLoading(false));
  }, [selectedBuilding, locale, edit]);

  useEffect(() => {
    if (didPreselectUnitRef.current) return;
    if (!preselectUnitId || !selectedBuilding) return;
    if (loading) return;
    const unitId = Number(preselectUnitId);
    if (!Number.isInteger(unitId) || unitId <= 0) return;
    const unit = units.find((item) => item.id === unitId);
    if (!unit) return;
    didPreselectUnitRef.current = true;
    void handleSelectUnitRef.current(unit);
  }, [preselectUnitId, selectedBuilding, units, loading]);

  const persistProgress = useCallback(
    (nextStep: Step) => {
      const unit = selectedUnitRef.current;
      const building = selectedBuildingRef.current;
      if (!unit || !building) return;
      saveApplyProgress({
        unitId: unit.id,
        buildingId: building.id,
        step: nextStep,
        form: formRef.current,
        roommates: roommatesRef.current,
        includeGuarantor: includeGuarantorRef.current,
        guarantor: guarantorRef.current,
        draftSession: draftSessionRef.current,
        idKind: idKindRef.current,
        updatedAt: new Date().toISOString(),
      });
    },
    []
  );

  // Debounced autosave while a unit draft is in progress.
  useEffect(() => {
    if (!selectedUnit || !selectedBuilding) return;
    const timer = window.setTimeout(() => {
      persistProgress(step);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [
    form,
    roommates,
    guarantor,
    includeGuarantor,
    idKind,
    draftSession,
    step,
    selectedUnit,
    selectedBuilding,
    persistProgress,
  ]);

  // Flush draft synchronously when the tab is hidden / app-switched / page frozen.
  useEffect(() => {
    if (!selectedUnit || !selectedBuilding) return;
    const flush = () => persistProgress(stepRef.current);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    const onPageHide = () => flush();
    const onFreeze = () => flush();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    // Chrome Android discards tabs via freeze when available.
    document.addEventListener("freeze", onFreeze as EventListener);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("freeze", onFreeze as EventListener);
    };
  }, [selectedUnit, selectedBuilding, persistProgress]);

  const restoreFromSaved = useCallback(
    async (
      building: Building,
      unit: Unit,
      saved: NonNullable<ReturnType<typeof loadApplyProgress>>
    ): Promise<boolean> => {
      setSelectedBuilding(building);
      setSelectedUnit(unit);
      setSubmittedApplicationId(null);
      setError(null);
      setLoading(true);

      try {
        let nextDraftSession: DraftSession | null = saved.draftSession ?? null;
        let nextIdKind: IdDocumentKind = saved.idKind ?? "passport";
        const matchesBuilding = saved.buildingId === building.id;

        if (matchesBuilding) {
          setForm({
            ...emptyForm,
            ...(saved.form as FormFields),
            housing_status:
              (saved.form as FormFields).housing_status === "own_home"
                ? "own_home"
                : "renting",
          });
          setRoommates(
            saved.roommates.length ? saved.roommates : [{ name: "", email: "" }]
          );
          setIncludeGuarantor(saved.includeGuarantor);
          setGuarantor(saved.guarantor);
          setStep(isFormStep(saved.step) ? saved.step : "contact");
        } else {
          setForm(emptyForm);
          setRoommates([{ name: "", email: "" }]);
          setIncludeGuarantor(false);
          setGuarantor({ name: "", email: "", phone: "" });
          setStep("contact");
          nextDraftSession = null;
        }

        if (!nextDraftSession?.uploadToken) {
          const app = await createApplicationDraft(unit.id);
          if (!app.primary_member_id || !app.upload_token) {
            throw new Error(t(locale, "error"));
          }
          nextDraftSession = {
            applicationId: app.id,
            memberId: app.primary_member_id,
            uploadToken: app.upload_token,
          };
        }

        setDraftSession(nextDraftSession);
        setIdKind(nextIdKind);
        setIdDocuments([]);
        setIncomeDocuments([]);
        saveApplyProgress({
          unitId: unit.id,
          buildingId: building.id,
          step:
            matchesBuilding && isFormStep(saved.step) ? saved.step : "contact",
          form: matchesBuilding
            ? {
                ...emptyForm,
                ...(saved.form as FormFields),
                housing_status:
                  (saved.form as FormFields).housing_status === "own_home"
                    ? "own_home"
                    : "renting",
              }
            : emptyForm,
          roommates:
            matchesBuilding && saved.roommates.length
              ? saved.roommates
              : [{ name: "", email: "" }],
          includeGuarantor: matchesBuilding ? saved.includeGuarantor : false,
          guarantor: matchesBuilding
            ? saved.guarantor
            : { name: "", email: "", phone: "" },
          draftSession: nextDraftSession,
          idKind: nextIdKind,
          updatedAt: new Date().toISOString(),
        });
        return true;
      } catch (e) {
        setError(formatClientFetchError(e, locale, t(locale, "error")));
        setSelectedUnit(null);
        setDraftSession(null);
        return false;
      } finally {
        setLoading(false);
      }
    },
    [locale]
  );

  // Resume latest draft after buildings load / after Android kills the tab.
  const resumeInFlightRef = useRef(false);
  /** When true, user is deliberately on building pick — skip visibility auto-resume. */
  const suppressVisibilityResumeRef = useRef(false);
  const tryResumeLatestDraft = useCallback(async () => {
    if (resumeInFlightRef.current) return false;
    if (selectedUnitRef.current) return false;
    if (stepRef.current !== "building") return false;
    if (buildings.length === 0) return false;

    const saved = loadLatestApplyProgress();
    if (!saved) return false;
    const building = buildings.find((b) => b.id === saved.buildingId);
    if (!building) return false;

    resumeInFlightRef.current = true;
    setLoading(true);
    try {
      const unitList = await fetchUnits(building.id);
      setUnits(unitList);
      // Bail if user navigated away while units were loading.
      if (selectedUnitRef.current) return false;
      if (stepRef.current !== "building") return false;
      if (
        selectedBuildingRef.current &&
        selectedBuildingRef.current.id !== building.id
      ) {
        return false;
      }
      const unit = unitList.find((u) => u.id === saved.unitId);
      if (!unit) return false;
      const ok = await restoreFromSaved(building, unit, saved);
      if (ok) {
        suppressVisibilityResumeRef.current = false;
        setShowDraftBanner(true);
      }
      return ok;
    } catch (e) {
      setError(formatClientFetchError(e, locale, t(locale, "error")));
      return false;
    } finally {
      setLoading(false);
      resumeInFlightRef.current = false;
    }
  }, [buildings, restoreFromSaved, locale]);

  useEffect(() => {
    if (edit || loading || didAttemptDraftResume) return;
    if (step !== "building" || selectedUnit) return;
    if (preselectBuildingId || preselectUnitId) {
      didAttemptDraftResume = true;
      return;
    }
    if (buildings.length === 0) return;

    const saved = loadLatestApplyProgress();
    if (!saved) {
      didAttemptDraftResume = true;
      return;
    }

    // One automatic attempt per cold load. BFCache pageshow can still retry.
    void tryResumeLatestDraft().finally(() => {
      didAttemptDraftResume = true;
    });
  }, [
    edit,
    loading,
    step,
    selectedUnit,
    buildings,
    tryResumeLatestDraft,
    preselectBuildingId,
    preselectUnitId,
  ]);

  // BFCache soft-reload only — visibility-change resume hijacked intentional building re-picks.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      if (suppressVisibilityResumeRef.current) return;
      if (document.visibilityState === "hidden") return;
      if (selectedUnitRef.current) return;
      if (stepRef.current !== "building") return;
      if (preselectBuildingId || preselectUnitId) return;
      if (buildings.length === 0) return;
      if (!loadLatestApplyProgress()) return;
      if (resumeInFlightRef.current) return;
      void tryResumeLatestDraft().then((ok) => {
        if (ok) didAttemptDraftResume = true;
      });
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [buildings, tryResumeLatestDraft, preselectBuildingId, preselectUnitId]);

  const handleStartOver = () => {
    if (selectedUnit) clearApplyProgress(selectedUnit.id);
    else {
      const latest = loadLatestApplyProgress();
      if (latest) clearApplyProgress(latest.unitId);
    }
    suppressVisibilityResumeRef.current = true;
    didAttemptDraftResume = true;
    setShowDraftBanner(false);
    setSelectedBuilding(null);
    setSelectedUnit(null);
    setSubmittedApplicationId(null);
    setDraftSession(null);
    setIdKind("passport");
    setIdDocuments([]);
    setIncomeDocuments([]);
    setForm(emptyForm);
    setRoommates([{ name: "", email: "" }]);
    setIncludeGuarantor(false);
    setGuarantor({ name: "", email: "", phone: "" });
    setUnits([]);
    setFieldErrors({});
    setError(null);
    setErrorStep(null);
    setStep("building");
  };

  const fieldErrorsForFormStep = (
    formStep: (typeof FORM_STEPS)[number]
  ): ApplyFieldErrors => {
    const input = validationInput();
    switch (formStep) {
      case "contact":
        return personalFieldErrors(input.email, form.phone);
      case "documents":
        return {};
      case "personal":
        return personalFieldErrors(input.email, form.phone, form.date_of_birth);
      case "addresses":
        return addressFieldErrors(input);
      case "housing":
        return housingFieldErrors(input);
      case "references": {
        const errors = incomeFieldErrors(input);
        // Employment type (incl. guarantor_pays) is chosen on this step.
        if (employmentRequiresGuarantor(form.employment_type)) {
          Object.assign(
            errors,
            housingFieldErrors({
              ...input,
              includeGuarantor: true,
              guarantor,
            })
          );
        }
        return errors;
      }
      case "other":
      case "review":
        if (employmentRequiresGuarantor(form.employment_type)) {
          return housingFieldErrors({
            ...input,
            includeGuarantor: true,
            guarantor,
          });
        }
        return {};
      default:
        return {};
    }
  };

  const continueToStep = (next: Step) => {
    setError(null);
    setErrorStep(null);
    persistProgress(next);
    setStep(next);
  };

  const askOrContinuePastAddresses = (next: Step) => {
    if (blockWithFieldErrors(addressFieldErrors(addressValidationFields()))) {
      return false;
    }
    if (needsPreviousLandlordContactConfirm(addressValidationFields())) {
      setPendingAfterLandlordConfirm(next);
      setPreviousLandlordConfirmOpen(true);
      return false;
    }
    setError(null);
    setErrorStep(null);
    continueToStep(next);
    return true;
  };

  const confirmNoPreviousLandlordContact = () => {
    const nextForm: FormFields = {
      ...formRef.current,
      no_previous_landlord_contact: true,
      previous_landlord_name: "",
      previous_landlord_phone: "",
    };
    formRef.current = nextForm;
    setForm(nextForm);
    setPreviousLandlordConfirmOpen(false);
    const next = pendingAfterLandlordConfirm ?? "housing";
    setPendingAfterLandlordConfirm(null);
    setError(null);
    setErrorStep(null);
    continueToStep(next);
  };

  const goToFormStep = (target: (typeof FORM_STEPS)[number]) => {
    setError(null);
    const currentIdx = FORM_STEPS.indexOf(step as (typeof FORM_STEPS)[number]);
    const targetIdx = FORM_STEPS.indexOf(target);
    if (currentIdx >= 0 && targetIdx > currentIdx) {
      for (let i = currentIdx; i < targetIdx; i++) {
        const stepErrors = fieldErrorsForFormStep(FORM_STEPS[i]);
        if (blockWithFieldErrors(stepErrors)) {
          const guarantorBlocked = Object.keys(stepErrors).some(
            (k) => k === "guarantor" || k.startsWith("guarantor_")
          );
          const dest = guarantorBlocked ? "housing" : FORM_STEPS[i];
          if (
            employmentRequiresGuarantor(form.employment_type) &&
            (stepErrors.guarantor === "guarantor_required_pays" ||
              stepErrors.guarantor_name === "required" ||
              stepErrors.guarantor_email === "required" ||
              stepErrors.guarantor_phone === "required")
          ) {
            setError(t(locale, "guarantorRequiredPaysHint"));
          }
          setErrorStep(dest);
          setStep(dest);
          persistProgress(dest);
          return;
        }
        if (
          FORM_STEPS[i] === "addresses" &&
          needsPreviousLandlordContactConfirm(addressValidationFields())
        ) {
          setErrorStep("addresses");
          setStep("addresses");
          persistProgress("addresses");
          setPendingAfterLandlordConfirm(target);
          setPreviousLandlordConfirmOpen(true);
          return;
        }
        if (
          FORM_STEPS[i] === "documents" &&
          (!idUploadComplete(
            idKind,
            idDocuments.map((doc) => doc.document_type)
          ) ||
            !incomeDocuments.some((doc) => doc.document_type === "pay_slip_1"))
        ) {
          setError(t(locale, "documentsGateBlocked"));
          setErrorStep("documents");
          setStep("documents");
          persistProgress("documents");
          return;
        }
        if (
          FORM_STEPS[i] === "references" &&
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
          setErrorStep("references");
          setStep("references");
          persistProgress("references");
          return;
        }
      }
    }
    persistProgress(target);
    setStep(target);
  };

  const handleSelectBuilding = (b: Building) => {
    suppressVisibilityResumeRef.current = true;
    setSelectedBuilding(b);
    setSelectedUnit(null);
    setSubmittedApplicationId(null);
    setDraftSession(null);
    setIdKind("passport");
    setIdDocuments([]);
    setForm(emptyForm);
    setRoommates([{ name: "", email: "" }]);
    setIncludeGuarantor(false);
    setGuarantor({ name: "", email: "", phone: "" });
    setStep("unit");
  };

  const handleSelectUnit = async (u: Unit) => {
    if (!selectedBuilding) return;
    setSelectedUnit(u);
    setSubmittedApplicationId(null);
    setError(null);
    setLoading(true);

    try {
      const saved = loadApplyProgress(u.id);
      let nextDraftSession: DraftSession | null = saved?.draftSession ?? null;
      let nextIdKind: IdDocumentKind = saved?.idKind ?? "passport";
      let nextForm: FormFields = emptyForm;
      let nextRoommates = [{ name: "", email: "" }];
      let nextIncludeGuarantor = false;
      let nextGuarantor = { name: "", email: "", phone: "" };
      let nextStep: Step = "contact";

      if (saved && saved.buildingId === selectedBuilding.id) {
        nextForm = {
          ...emptyForm,
          ...(saved.form as FormFields),
          housing_status:
            (saved.form as FormFields).housing_status === "own_home"
              ? "own_home"
              : "renting",
        };
        nextRoommates = saved.roommates.length
          ? saved.roommates
          : [{ name: "", email: "" }];
        nextIncludeGuarantor = saved.includeGuarantor;
        nextGuarantor = saved.guarantor;
        nextStep = isFormStep(saved.step) ? saved.step : "contact";
      } else {
        nextDraftSession = null;
      }

      setForm(nextForm);
      setRoommates(nextRoommates);
      setIncludeGuarantor(nextIncludeGuarantor);
      setGuarantor(nextGuarantor);
      setStep(nextStep);

      if (!nextDraftSession?.uploadToken) {
        const app = await createApplicationDraft(u.id);
        if (!app.primary_member_id || !app.upload_token) {
          throw new Error(t(locale, "error"));
        }
        nextDraftSession = {
          applicationId: app.id,
          memberId: app.primary_member_id,
          uploadToken: app.upload_token,
        };
      }

      setDraftSession(nextDraftSession);
      setIdKind(nextIdKind);
      setIdDocuments([]);
      setIncomeDocuments([]);
      saveApplyProgress({
        unitId: u.id,
        buildingId: selectedBuilding.id,
        step: nextStep,
        form: nextForm,
        roommates: nextRoommates,
        includeGuarantor: nextIncludeGuarantor,
        guarantor: nextGuarantor,
        draftSession: nextDraftSession,
        idKind: nextIdKind,
        updatedAt: new Date().toISOString(),
      });
    } catch (e) {
      setError(formatClientFetchError(e, locale, t(locale, "error")));
      setSelectedUnit(null);
      setDraftSession(null);
    } finally {
      setLoading(false);
    }
  };
  handleSelectUnitRef.current = handleSelectUnit;

  const addressValidationFields = () => {
    const ownsHome = form.housing_status === "own_home";
    return toAddressValidationInput(form, {
      requireLeaseInName: !ownsHome,
      requireLandlord: !ownsHome,
    });
  };

  const validationInput = () => ({
    move_in_date: form.move_in_date,
    unit_earliest_move_in: selectedUnit?.earliest_move_in_date ?? null,
    unit_available_date: selectedUnit?.available_date ?? null,
    email: form.email,
    date_of_birth: form.date_of_birth,
    phone: form.phone,
    roommates: form.renting_with_others ? roommates : [],
    includeGuarantor:
      includeGuarantor || employmentRequiresGuarantor(form.employment_type),
    guarantor:
      includeGuarantor || employmentRequiresGuarantor(form.employment_type)
        ? guarantor
        : null,
    address_not_in_canada: form.address_not_in_canada,
    landlord_phone: form.landlord_phone,
    landlord_name: form.landlord_name,
    previous_landlord_phone: form.previous_landlord_phone,
    previous_landlord_name: form.previous_landlord_name,
    no_previous_landlord_contact: form.no_previous_landlord_contact,
    hr_phone: form.hr_phone,
    hr_name: form.hr_name,
    employer_name: form.employer_name,
    employment_type: form.employment_type,
    monthly_net_income: form.monthly_net_income,
    include_additional_income: form.include_additional_income,
    additional_income_kind: form.additional_income_kind,
    additional_monthly_net_income: form.additional_monthly_net_income,
    ...addressValidationFields(),
  });

  const moveInUnitContext = () =>
    selectedUnit
      ? {
          earliest_move_in_date: selectedUnit.earliest_move_in_date,
          available_date: selectedUnit.available_date,
        }
      : null;

  const moveInHint = (): string | null => {
    if (!selectedUnit) return null;
    if (isImmediateAvailability(selectedUnit.available_date)) {
      return t(locale, "moveInHintImmediate");
    }
    const parsed = parseUnitAvailableDate(selectedUnit.available_date);
    if (parsed) {
      return t(locale, "moveInHintAvailableFrom").replace("{date}", parsed);
    }
    if (selectedUnit.available_date) {
      return `${t(locale, "available")}: ${selectedUnit.available_date}`;
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnit || !draftSession) return;
    const input = validationInput();
    const issue = findFirstValidationIssue(input);
    if (issue) {
      const errors =
        issue.step === "contact" || issue.step === "personal"
          ? personalFieldErrors(
              input.email,
              input.phone,
              issue.step === "personal" ? form.date_of_birth : undefined
            )
          : issue.step === "addresses"
            ? addressFieldErrors(input)
            : issue.step === "housing"
              ? housingFieldErrors(input)
              : incomeFieldErrors(input);
      blockWithFieldErrors(errors);
      setErrorStep(issue.step);
      persistProgress(issue.step);
      setStep(issue.step);
      return;
    }
    if (
      !idUploadComplete(
        idKind,
        idDocuments.map((doc) => doc.document_type)
      )
    ) {
      setError(t(locale, "idUploadRequired"));
      setErrorStep("documents");
      persistProgress("documents");
      setStep("documents");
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
      setErrorStep("references");
      persistProgress("references");
      setStep("references");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await updateApplication(
        draftSession.applicationId,
        draftSession.uploadToken,
        clearEmptiedFields(
          formPayload(
            form,
            roommates,
            includeGuarantor || employmentRequiresGuarantor(form.employment_type)
              ? guarantor
              : null
          )
        )
      );
      const app = await submitApplicationById(
        draftSession.applicationId,
        draftSession.uploadToken,
        { preferred_locale: locale }
      );
      clearApplyProgress(selectedUnit.id);
      setSubmittedApplicationId(app.id);
      setDraftSession(null);
      setStep("done");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message.includes("sign the consent")) {
        setConsent({ signed: false });
        setConsentError(t(locale, "consentRequiredToSubmit"));
        return;
      }
      const mapped = applyMappedSubmitError(err, input);
      if (mapped) {
        persistProgress(mapped.step);
        setStep(mapped.step);
      } else {
        setError(formatClientFetchError(err, locale, t(locale, "error")));
      }
    } finally {
      setSubmitting(false);
    }
  };

  /** Sync the draft, then load whether this member already signed. */
  const loadConsentStatus = useCallback(async () => {
    const session = draftSessionRef.current;
    if (!session) return;
    try {
      await updateApplication(
        session.applicationId,
        session.uploadToken,
        clearEmptiedFields(
          formPayload(
            formRef.current,
            roommatesRef.current,
            includeGuarantorRef.current ? guarantorRef.current : null
          )
        )
      );
      const result = await fetchCreditConsent(
        session.applicationId,
        session.uploadToken
      );
      setConsent(result);
      setConsentError(null);
    } catch (err) {
      setConsentError(
        formatClientFetchError(err, locale, t(locale, "consentError"))
      );
    }
  }, [locale]);

  const handleConsentSign = useCallback(
    async (pngDataUrl: string) => {
      const session = draftSessionRef.current;
      if (!session) return;
      setConsentSigning(true);
      setConsentError(null);
      try {
        await updateApplication(
          session.applicationId,
          session.uploadToken,
          clearEmptiedFields(
            formPayload(
              formRef.current,
              roommatesRef.current,
              includeGuarantorRef.current ? guarantorRef.current : null
            )
          )
        );
        const result = await signCreditConsent(
          session.applicationId,
          session.uploadToken,
          pngDataUrl
        );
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
    [locale]
  );

  useEffect(() => {
    if (step === "review") void loadConsentStatus();
  }, [step, loadConsentStatus]);

  const consentSatisfied = consent?.signed === true;

  const setField = <K extends keyof FormFields>(key: K, value: FormFields[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    clearFieldError(key);
    setError(null);
    setErrorStep(null);
  };

  const formStepIndex =
    step === "done" ? FORM_STEPS.length : FORM_STEPS.indexOf(step as (typeof FORM_STEPS)[number]);
  const showFormProgress = FORM_STEPS.includes(step as (typeof FORM_STEPS)[number]) || step === "done";

  const backFromForm = () => {
    const idx = FORM_STEPS.indexOf(step as (typeof FORM_STEPS)[number]);
    if (idx <= 0) {
      setStep("unit");
      return;
    }
    setStep(FORM_STEPS[idx - 1]);
  };

  const ReviewRow = ({ label, value }: { label: string; value: string | null | undefined }) =>
    value ? (
      <div className="px-4 py-3">
        <dt className="text-[0.7rem] font-medium uppercase tracking-[0.12em] text-[#a8a29e]">
          {label}
        </dt>
        <dd className="mt-1 text-sm text-[#292524]">{value}</dd>
      </div>
    ) : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col px-5 pb-10 pt-0">
      <header className="sticky top-0 z-20 -mx-5 mb-8 border-b border-[#e7e0d5] bg-[#f4f1ec]/95 px-5 pb-4 pt-4 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[1.65rem] font-semibold leading-tight text-[#292524]">
              {t(locale, "title")}
            </h1>
            <p className="mt-2 text-[0.95rem] leading-relaxed text-[#57534e]">
              {preselectBuildingId && preselectUnitId
                ? t(locale, "subtitleFromListing")
                : t(locale, "subtitle")}
            </p>
          </div>
          <LocaleToggle locale={locale} onChange={setLocale} />
        </div>

        {showFormProgress && (
          <nav className="mt-6 flex gap-1" aria-label="Application steps">
            {FORM_STEPS.map((s, i) => {
              const active = step === s;
              const done = formStepIndex > i || step === "done";
              const hasError = errorStep === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => goToFormStep(s)}
                  aria-current={active ? "step" : undefined}
                  className={`flex flex-1 flex-col gap-1.5 rounded-md px-1 py-1.5 text-left transition ${
                    hasError
                      ? "bg-[#fdf5f5] ring-1 ring-[#b91c1c]/60"
                      : active
                        ? "bg-[#e8f0ea] ring-1 ring-[#3d5a45]/40"
                        : "hover:bg-[#f5f2ec]"
                  }`}
                >
                  <div
                    className={`rounded-full transition-colors ${
                      active ? "h-1.5" : "h-1"
                    } ${
                      hasError
                        ? "bg-[#b91c1c]"
                        : active || done
                          ? "bg-[#3d5a45]"
                          : "bg-[#e7e0d5]"
                    }`}
                  />
                  <span
                    className={`truncate text-[0.65rem] leading-tight ${
                      hasError
                        ? "font-semibold text-[#7f1d1d]"
                        : active
                          ? "font-semibold text-[#1c1917]"
                          : done
                            ? "font-medium text-[#44403c]"
                            : "text-[#a8a29e]"
                    }`}
                  >
                    {stepLabel(s, locale)}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Form steps use StepAlert near Continue — avoid duplicating the same banner here. */}
      {error &&
      !["contact", "documents", "personal", "addresses", "housing", "references", "other", "review"].includes(
        step
      ) ? (
        <div className="mb-5 whitespace-pre-line rounded border border-[#e7c4c4] bg-[#fdf5f5] px-4 py-3 text-sm text-[#7f1d1d]">
          {error}
        </div>
      ) : null}

      {showDraftBanner && (
        <div className="mb-5 flex items-start justify-between gap-3 rounded border border-[#c9dcc9] bg-[#f6faf6] px-4 py-3 text-sm text-[#1a3d22]">
          <p className="leading-relaxed">{t(locale, "draftRestoredBanner")}</p>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <button
              type="button"
              onClick={handleStartOver}
              className="text-sm font-medium text-[#3d5a45] underline-offset-2 hover:underline"
            >
              {t(locale, "draftStartOver")}
            </button>
            <button
              type="button"
              onClick={() => setShowDraftBanner(false)}
              className="text-xs text-[#78716c] underline-offset-2 hover:underline"
            >
              {t(locale, "cancel")}
            </button>
          </div>
        </div>
      )}

      {loading && (step === "building" || step === "unit") && (
        <p className="py-8 text-center text-sm text-[#78716c]">
          {t(locale, "loading")}
        </p>
      )}

      {!loading && step === "building" && (
        <section>
          <h2 className="mb-5 text-base font-medium text-[#292524]">
            {t(locale, "selectBuilding")}
          </h2>
          {buildings.length === 0 ? (
            <p className="rounded border border-[#e7e0d5] bg-[#fffef9] px-4 py-6 text-sm leading-relaxed text-[#57534e]">
              {t(locale, "noBuildings")}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {buildings.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectBuilding(b)}
                    className="group w-full rounded border border-[#e7e0d5] bg-[#fffef9] px-4 py-4 text-left transition hover:border-[#3d5a45]"
                  >
                    <span className="block font-medium text-[#292524] group-hover:text-[#3d5a45]">
                      {buildingLabel(b.name, b.address)}
                    </span>
                    <span className="mt-1 block text-sm leading-snug text-[#78716c]">
                      {b.address}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6">
            <ParkingCards locale={locale} />
          </div>
        </section>
      )}

      {step === "unit" && selectedBuilding && !loading && (
        <section>
          <button
            type="button"
            onClick={() => {
              suppressVisibilityResumeRef.current = true;
              setSelectedBuilding(null);
              setUnits([]);
              setStep("building");
            }}
            className="mb-5 text-sm text-[#57534e] underline-offset-2 hover:underline"
          >
            ← {t(locale, "previousStep")}
          </button>
          <h2 className="text-base font-medium text-[#292524]">
            {t(locale, "selectUnit")}
          </h2>
          <p className="mb-5 mt-1 text-sm text-[#78716c]">
            {buildingLabel(selectedBuilding.name, selectedBuilding.address)}
          </p>
          <ul className="space-y-2.5">
            {units.map((u) => {
              const rentLabel = formatRent(u.rent, locale);
              return (
                <li key={u.id}>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSelectUnit(u)}
                    className="group w-full rounded border border-[#e7e0d5] bg-[#fffef9] px-4 py-4 text-left transition hover:border-[#3d5a45] disabled:opacity-60"
                  >
                    <span className="block font-medium text-[#292524]">
                      {u.unit_number}
                    </span>
                    {u.civic_number && (
                      <span className="mt-1 block text-sm text-[#78716c]">
                        {u.civic_number}
                      </span>
                    )}
                    {rentLabel && (
                      <span className="mt-1.5 block text-sm text-[#44403c]">
                        {t(locale, "rent")}: {rentLabel}
                      </span>
                    )}
                    {u.available_date && (
                      <span className="mt-0.5 block text-sm text-[#78716c]">
                        {t(locale, "available")}: {u.available_date}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-6">
            <ParkingCards locale={locale} buildingNames={[selectedBuilding.name]} />
          </div>
        </section>
      )}

      {edit && step !== "done" && (
        <p className="mb-5 rounded border border-[#c9dcc9] bg-[#f6faf6] px-4 py-3 text-sm leading-relaxed text-[#1a3d22]">
          {t(locale, "editApplicationBanner")}
        </p>
      )}

      {step === "contact" && (
        <section>
          {!edit && (
            <button
              type="button"
              onClick={() => setStep("unit")}
              className="mb-5 text-sm text-[#57534e] underline-offset-2 hover:underline"
            >
              ← {t(locale, "previousStep")}
            </button>
          )}
          <h2 className="mb-2 text-base font-medium text-[#292524]">
            {t(locale, "contactInfo")}
          </h2>
          <p className="mb-5 text-sm leading-relaxed text-[#78716c]">
            {t(locale, "contactInfoHint")}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (blockWithFieldErrors(personalFieldErrors(form.email, form.phone))) return;
              if (!form.given_name.trim() || !form.family_name.trim()) {
                setError(t(locale, "fieldRequired"));
                return;
              }
              if (!draftSession) {
                setError(t(locale, "error"));
                return;
              }
              setError(null);
              void (async () => {
                setSubmitting(true);
                try {
                  await updateApplication(
                    draftSession.applicationId,
                    draftSession.uploadToken,
                    {
                      given_name: form.given_name,
                      family_name: form.family_name,
                      email: form.email,
                      phone: form.phone,
                    }
                  );
                  continueToStep("documents");
                } catch (err) {
                  if (err instanceof ApiError && err.status === 409) {
                    const data = err.data;
                    const url =
                      data &&
                      typeof data === "object" &&
                      typeof (data as { add_guarantor_url?: unknown }).add_guarantor_url ===
                        "string"
                        ? (data as { add_guarantor_url: string }).add_guarantor_url
                        : null;
                    if (url) {
                      window.location.assign(url);
                      return;
                    }
                  }
                  if (!applyMappedSubmitError(err)) {
                    setError(formatClientFetchError(err, locale, t(locale, "error")));
                  }
                } finally {
                  setSubmitting(false);
                }
              })();
            }}
            className="space-y-4"
          >
            <label className="block text-sm text-[#57534e]">
              {t(locale, "givenName")}
              <input
                type="text"
                required
                autoComplete="given-name"
                value={form.given_name}
                onChange={(e) => setField("given_name", e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block text-sm text-[#57534e]">
              {t(locale, "familyName")}
              <input
                type="text"
                required
                autoComplete="family-name"
                value={form.family_name}
                onChange={(e) => setField("family_name", e.target.value)}
                className={inputClass}
              />
            </label>
            <div id="apply-field-email">
            <label className="block text-sm text-[#57534e]">
              {t(locale, "email")}
              <input
                type="email"
                required
                autoComplete="email"
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                onBlur={() => {
                  const code = validateEmailUniqueness(
                    form.email,
                    otherEmailsForPrimary(validationInput())
                  );
                  setFieldValidation("email", code);
                }}
                className={inputClassFor("email")}
              />
              {fieldHint("email")}
            </label>
            </div>
            <div id="apply-field-phone" className="block text-sm text-[#57534e]">
              <span className="block">{t(locale, "phone")}</span>
              <PhoneField
                locale={locale}
                required
                invalid={!!fieldErrors.phone}
                value={form.phone}
                onChange={(value) => {
                  setField("phone", value);
                  clearFieldError("phone");
                }}
              />
              {fieldHint("phone")}
            </div>
            <StepAlert />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded bg-[#3d5a45] py-3.5 text-sm font-medium text-[#f4f1ec] transition hover:bg-[#334d3a] disabled:opacity-60"
            >
              {submitting ? t(locale, "loading") : t(locale, "continue")}
            </button>
          </form>
        </section>
      )}

      {step === "documents" && (
        <section>
          <button
            type="button"
            onClick={backFromForm}
            className="mb-5 text-sm text-[#57534e] underline-offset-2 hover:underline"
          >
            ← {t(locale, "previousStep")}
          </button>
          <h2 className="mb-2 text-base font-medium text-[#292524]">
            {t(locale, "documentsGateTitle")}
          </h2>
          <p className="mb-5 text-sm leading-relaxed text-[#78716c]">
            {t(locale, "documentsGateHint")}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const idOk = idUploadComplete(
                idKind,
                idDocuments.map((doc) => doc.document_type)
              );
              const payslipOk = incomeDocuments.some(
                (doc) => doc.document_type === "pay_slip_1"
              );
              if (!idOk || !payslipOk) {
                setError(t(locale, "documentsGateBlocked"));
                setErrorStep("documents");
                return;
              }
              setError(null);
              continueToStep("personal");
            }}
            className="space-y-4"
          >
            {draftSession ? (
              <StepDocumentUpload
                mode="member"
                locale={locale}
                applicationId={draftSession.applicationId}
                memberId={draftSession.memberId}
                uploadToken={draftSession.uploadToken}
                idKind={idKind}
                onIdKindChange={(kind) => {
                  setIdKind(kind);
                  saveApplyProgress({
                    unitId: selectedUnit!.id,
                    buildingId: selectedBuilding!.id,
                    step: "documents",
                    form,
                    roommates,
                    includeGuarantor,
                    guarantor,
                    draftSession,
                    idKind: kind,
                    updatedAt: new Date().toISOString(),
                  });
                }}
                onDocumentsChange={setIdDocuments}
              />
            ) : null}
            {draftSession ? (
              <StepIncomeUpload
                mode="member"
                locale={locale}
                applicationId={draftSession.applicationId}
                memberId={draftSession.memberId}
                uploadToken={draftSession.uploadToken}
                employmentType="employed"
                onEmploymentTypeChange={() => {
                  /* early gate locks employed for payslip slot */
                }}
                earlyPayslipOnly
                showNoIncomeOption={false}
                showGuarantorPaysOption={false}
                onDocumentsChange={setIncomeDocuments}
              />
            ) : null}
            <p className="text-sm text-[#78716c]">
              {t(locale, "documentsGateContactUs")}:{" "}
              <a
                href="/support"
                className="font-medium text-[#3d5a45] underline-offset-2 hover:underline"
              >
                /support
              </a>
              {" · "}
              <a
                href={`mailto:${PUBLIC_CONTACT_EMAIL}`}
                className="font-medium text-[#3d5a45] underline-offset-2 hover:underline"
              >
                {PUBLIC_CONTACT_EMAIL}
              </a>
            </p>
            <StepAlert />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded bg-[#3d5a45] py-3.5 text-sm font-medium text-[#f4f1ec] transition hover:bg-[#334d3a] disabled:opacity-60"
            >
              {submitting ? t(locale, "loading") : t(locale, "continue")}
            </button>
          </form>
        </section>
      )}

      {step === "personal" && (
        <section>
          <button
            type="button"
            onClick={backFromForm}
            className="mb-5 text-sm text-[#57534e] underline-offset-2 hover:underline"
          >
            ← {t(locale, "previousStep")}
          </button>
          <h2 className="mb-2 text-base font-medium text-[#292524]">
            {t(locale, "personalInfo")}
          </h2>
          <p className="mb-5 text-sm leading-relaxed text-[#78716c]">
            {t(locale, "personalDetailsHint")}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (blockWithFieldErrors(personalFieldErrors(form.email, form.phone, form.date_of_birth))) return;
              if (!draftSession) {
                setError(t(locale, "error"));
                return;
              }
              setError(null);
              void (async () => {
                setSubmitting(true);
                try {
                  await updateApplication(
                    draftSession.applicationId,
                    draftSession.uploadToken,
                    {
                      given_name: form.given_name,
                      family_name: form.family_name,
                      date_of_birth: form.date_of_birth,
                      email: form.email,
                      phone: form.phone,
                      facebook_url: form.facebook_url || undefined,
                      linkedin_url: form.linkedin_url || undefined,
                    }
                  );
                  continueToStep("addresses");
                } catch (err) {
                  if (!applyMappedSubmitError(err)) {
                    setError(formatClientFetchError(err, locale, t(locale, "error")));
                  }
                } finally {
                  setSubmitting(false);
                }
              })();
            }}
            className="space-y-4"
          >
            <div id="apply-field-date_of_birth">
            <label className="block text-sm text-[#57534e]">
              {t(locale, "dateOfBirth")}
              <input
                type="date"
                required
                max={adultMaxDateOfBirthString()}
                value={form.date_of_birth}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm((f) => ({ ...f, date_of_birth: value }));
                  setError(null);
                  setErrorStep(null);
                  setFieldValidation(
                    "date_of_birth",
                    value ? validateDateOfBirth(value) : null
                  );
                }}
                onBlur={() => {
                  if (form.date_of_birth) {
                    setFieldValidation(
                      "date_of_birth",
                      validateDateOfBirth(form.date_of_birth)
                    );
                  }
                }}
                className={inputClassFor("date_of_birth")}
              />
              <p className="mt-1 text-xs text-[#78716c]">{t(locale, "dateOfBirthHint")}</p>
              {fieldHint("date_of_birth")}
            </label>
            </div>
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
            <StepAlert />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded bg-[#3d5a45] py-3.5 text-sm font-medium text-[#f4f1ec] transition hover:bg-[#334d3a] disabled:opacity-60"
            >
              {submitting ? t(locale, "loading") : t(locale, "continue")}
            </button>
          </form>
        </section>
      )}

      {step === "addresses" && (
        <section>
          <button
            type="button"
            onClick={backFromForm}
            className="mb-5 text-sm text-[#57534e] underline-offset-2 hover:underline"
          >
            ← {t(locale, "previousStep")}
          </button>
          <h2 className="mb-5 text-base font-medium text-[#292524]">
            {t(locale, "addresses")}
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askOrContinuePastAddresses("housing");
            }}
            className="space-y-4"
          >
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
                  // Soft nudge only — applicant can still uncheck guarantor.
                  if (checked) {
                    setIncludeGuarantor(true);
                  }
                }}
                className="mt-1"
              />
              <span>{t(locale, "addressNotInCanada")}</span>
            </label>
            <div id="apply-field-current_address">
              <AddressAutocomplete
                fieldKey="current-address"
                locale={locale}
                label={t(locale, "currentAddress")}
                value={form.current_address}
                manualOnly={form.address_not_in_canada}
                onChange={(address, placeId) => {
                  setField("current_address", address);
                  clearFieldError("current_address");
                  if (!form.address_not_in_canada) {
                    setField("current_place_id", placeId ?? "");
                  }
                }}
                required
                inputClass={inputClassFor("current_address")}
              />
              {fieldHint("current_address")}
            </div>
            {!form.address_not_in_canada ? (
              <label className="block text-sm text-[#57534e]">
                {t(locale, "addressApartment")}
                <input
                  type="text"
                  value={form.current_apartment}
                  onChange={(e) => setField("current_apartment", e.target.value)}
                  className={inputClassFor("current_apartment")}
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
              onLivedFromChange={(value) => {
                setField("current_address_lived_from", value);
                clearFieldError("current_address_lived_from");
              }}
              onLivedToChange={(value) => {
                setField("current_address_lived_to", value);
                clearFieldError("current_address_lived_to");
              }}
              onStillLivingChange={(checked) => {
                setForm((prev) => ({
                  ...prev,
                  still_at_current_address: checked,
                  current_address_lived_to: checked ? "" : prev.current_address_lived_to,
                }));
                clearFieldError("current_address_lived_to");
              }}
              inputClassFor={inputClassFor}
              fieldHint={fieldHint}
            />
            <fieldset id="apply-field-housing_status">
              <legend className="text-sm text-[#57534e]">
                {t(locale, "housingStatus")}
              </legend>
              <div className="mt-2 flex flex-col gap-2">
                <label className="flex items-center gap-2 text-sm text-[#292524]">
                  <input
                    type="radio"
                    name="housing_status"
                    checked={form.housing_status === "renting"}
                    onChange={() => setField("housing_status", "renting")}
                  />
                  {t(locale, "housingRenting")}
                </label>
                <label className="flex items-center gap-2 text-sm text-[#292524]">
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
                      clearFieldError("lease_in_name");
                      clearFieldError("landlord_name");
                      clearFieldError("landlord_phone");
                      clearFieldError("previous_landlord_name");
                      clearFieldError("previous_landlord_phone");
                      setError(null);
                      setErrorStep(null);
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
            {form.housing_status === "renting" ? (
              <>
            <div id="apply-field-landlord_name">
              <label className="block text-sm text-[#57534e]">
                {t(locale, "landlordName")}
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={form.landlord_name}
                  onChange={(e) => {
                    setField("landlord_name", e.target.value);
                    clearFieldError("landlord_name");
                  }}
                  className={inputClassFor("landlord_name")}
                />
              </label>
              {fieldHint("landlord_name")}
            </div>
            <div id="apply-field-landlord_phone" className="block text-sm text-[#57534e]">
              <span className="block">{t(locale, "landlordPhone")}</span>
              <PhoneField
                locale={locale}
                required
                invalid={!!fieldErrors.landlord_phone}
                value={form.landlord_phone}
                onChange={(value) => {
                  setField("landlord_phone", value);
                  syncPhoneValidation(value, form.hr_phone);
                }}
              />
              {fieldHint("landlord_phone")}
            </div>
            <fieldset id="apply-field-lease_in_name">
              <legend className="text-sm text-[#57534e]">
                {t(locale, "leaseInName")}
              </legend>
              <div className="mt-2 flex gap-4">
                <label className="flex items-center gap-2 text-sm text-[#292524]">
                  <input
                    type="radio"
                    name="lease_in_name"
                    required
                    checked={form.lease_in_name === true}
                    onChange={() => {
                      setField("lease_in_name", true);
                      clearFieldError("lease_in_name");
                    }}
                  />
                  {t(locale, "yes")}
                </label>
                <label className="flex items-center gap-2 text-sm text-[#292524]">
                  <input
                    type="radio"
                    name="lease_in_name"
                    checked={form.lease_in_name === false}
                    onChange={() => {
                      setField("lease_in_name", false);
                      clearFieldError("lease_in_name");
                    }}
                  />
                  {t(locale, "no")}
                </label>
              </div>
              <p className="mt-2 text-xs text-[#a8a29e]">
                {t(locale, "leaseInNameHint")}
              </p>
              {fieldHint("lease_in_name")}
            </fieldset>
              </>
            ) : null}
            <div id="apply-field-previous_address">
            <AddressAutocomplete
              fieldKey="previous-address"
              locale={locale}
              label={t(locale, "previousAddress")}
              value={form.previous_address}
              onChange={(address, placeId) => {
                setField("previous_address", address);
                clearFieldError("previous_address");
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
                onLivedFromChange={(value) => {
                  setField("previous_address_lived_from", value);
                  clearFieldError("previous_address_lived_from");
                }}
                onLivedToChange={(value) => {
                  setField("previous_address_lived_to", value);
                  clearFieldError("previous_address_lived_to");
                }}
                inputClassFor={inputClassFor}
                fieldHint={fieldHint}
              />
            ) : null}
            {form.housing_status === "renting" && form.previous_address.trim() ? (
              <>
                {form.no_previous_landlord_contact ? (
                  <p className="rounded border border-[#e7e0d5] bg-[#fffef9] px-3 py-2 text-sm text-[#57534e]">
                    {t(locale, "previousLandlordNoneNoted")}
                  </p>
                ) : null}
                <div id="apply-field-previous_landlord_name">
                  <label className="block text-sm text-[#57534e]">
                    {t(locale, "previousLandlordName")}
                    <input
                      type="text"
                      autoComplete="name"
                      value={form.previous_landlord_name}
                      onChange={(e) => {
                        setForm((prev) => ({
                          ...prev,
                          previous_landlord_name: e.target.value,
                          no_previous_landlord_contact: false,
                        }));
                        clearFieldError("previous_landlord_name");
                      }}
                      className={inputClassFor("previous_landlord_name")}
                    />
                  </label>
                  {fieldHint("previous_landlord_name")}
                </div>
                <div
                  id="apply-field-previous_landlord_phone"
                  className="block text-sm text-[#57534e]"
                >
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
                      setFieldValidation(
                        "previous_landlord_phone",
                        validatePhoneFormat(value)
                      );
                    }}
                  />
                  {fieldHint("previous_landlord_phone")}
                </div>
              </>
            ) : null}
            <StepAlert />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded bg-[#3d5a45] py-3.5 text-sm font-medium text-[#f4f1ec] transition hover:bg-[#334d3a] disabled:opacity-60"
            >
              {submitting ? t(locale, "loading") : t(locale, "continue")}
            </button>
          </form>
        </section>
      )}

      {step === "housing" && (
        <section>
          <button
            type="button"
            onClick={backFromForm}
            className="mb-5 text-sm text-[#57534e] underline-offset-2 hover:underline"
          >
            ← {t(locale, "previousStep")}
          </button>
          <h2 className="mb-5 text-base font-medium text-[#292524]">
            {t(locale, "housing")}
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (blockWithFieldErrors(housingFieldErrors(validationInput()))) return;
              setError(null);
              continueToStep("references");
            }}
            className="space-y-4"
          >
            <div id="apply-field-move_in_date">
            <label className="block text-sm text-[#57534e]">
              {t(locale, "moveInDate")}
              <input
                type="date"
                required
                min={unitEarliestMoveIn(moveInUnitContext())}
                value={form.move_in_date}
                onChange={(e) => {
                  const value = e.target.value;
                  setField("move_in_date", value);
                  if (value) {
                    setFieldValidation(
                      "move_in_date",
                      moveInValidationCode(value, moveInUnitContext())
                    );
                  }
                }}
                onBlur={() => {
                  if (!form.move_in_date) return;
                  setFieldValidation(
                    "move_in_date",
                    moveInValidationCode(form.move_in_date, moveInUnitContext())
                  );
                }}
                className={inputClassFor("move_in_date")}
              />
              {moveInHint() && (
                <p className="mt-1 text-xs text-[#78716c]">{moveInHint()}</p>
              )}
              {fieldHint("move_in_date")}
            </label>
            </div>
            <fieldset>
              <legend className="text-sm text-[#57534e]">
                {t(locale, "rentingWithOthers")}
              </legend>
              <div className="mt-2 flex gap-4">
                <label className="flex items-center gap-2 text-sm text-[#292524]">
                  <input
                    type="radio"
                    name="renting_with_others"
                    required
                    checked={form.renting_with_others === true}
                    onChange={() => setField("renting_with_others", true)}
                  />
                  {t(locale, "yes")}
                </label>
                <label className="flex items-center gap-2 text-sm text-[#292524]">
                  <input
                    type="radio"
                    name="renting_with_others"
                    checked={form.renting_with_others === false}
                    onChange={() => setField("renting_with_others", false)}
                  />
                  {t(locale, "no")}
                </label>
              </div>
            </fieldset>
            {form.renting_with_others && (
              <div className="space-y-4 rounded border border-[#e7e0d5] bg-[#fffef9] p-4">
                <p className="text-sm font-medium text-[#292524]">
                  {t(locale, "coTenantNames")}
                </p>
                {roommates.map((roommate, index) => (
                  <div key={index} className="space-y-3 border-t border-[#efe9df] pt-3 first:border-t-0 first:pt-0">
                    <label className="block text-sm text-[#57534e]">
                      {t(locale, "roommateName")}
                      <input
                        required
                        value={roommate.name}
                        onChange={(e) =>
                          setRoommates((rows) =>
                            rows.map((row, i) =>
                              i === index ? { ...row, name: e.target.value } : row
                            )
                          )
                        }
                        className={inputClass}
                      />
                    </label>
                    <div id={`apply-field-roommate_email_${index}`}>
                    <label className="block text-sm text-[#57534e]">
                      {t(locale, "roommateEmail")}
                      <input
                        type="email"
                        required
                        value={roommate.email}
                        onChange={(e) => {
                          const value = e.target.value;
                          const fieldKey = `roommate_email_${index}`;
                          clearFieldError(fieldKey);
                          setError(null);
                          setRoommates((rows) =>
                            rows.map((row, i) =>
                              i === index ? { ...row, email: value } : row
                            )
                          );
                          const input = validationInput();
                          const nextRoommates = input.roommates.map((row, i) =>
                            i === index ? { ...row, email: value } : row
                          );
                          const code = validateEmailUniqueness(
                            value,
                            otherEmailsForRoommate(
                              { ...input, roommates: nextRoommates },
                              index
                            )
                          );
                          if (code) setFieldValidation(fieldKey, code);
                        }}
                        onBlur={() => {
                          const fieldKey = `roommate_email_${index}`;
                          setFieldValidation(
                            fieldKey,
                            validateEmailUniqueness(
                              roommate.email,
                              otherEmailsForRoommate(validationInput(), index)
                            )
                          );
                        }}
                        className={inputClassFor(`roommate_email_${index}`)}
                      />
                      {fieldHint(`roommate_email_${index}`)}
                    </label>
                    </div>
                    {roommates.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRoommates((rows) => rows.filter((_, i) => i !== index))
                        }
                        className="text-sm text-[#57534e] underline-offset-2 hover:underline"
                      >
                        {t(locale, "removeRoommate")}
                      </button>
                    )}
                  </div>
                ))}
                {roommates.length < MAX_ROOMMATES && (
                  <button
                    type="button"
                    onClick={() =>
                      setRoommates((rows) => [...rows, { name: "", email: "" }])
                    }
                    className="text-sm font-medium text-[#3d5a45] underline-offset-2 hover:underline"
                  >
                    {t(locale, "addRoommate")}
                  </button>
                )}
              </div>
            )}
            <div className="rounded border border-[#e7e0d5] bg-[#fffef9] p-4">
              <h3 className="text-sm font-medium text-[#292524]">
                {employmentRequiresGuarantor(form.employment_type)
                  ? t(locale, "guarantorRequiredTitle")
                  : form.address_not_in_canada
                    ? t(locale, "guarantorRecommendedTitle")
                    : t(locale, "guarantorOptional")}
              </h3>
              {employmentRequiresGuarantor(form.employment_type) ? (
                <p className="mt-2 text-sm text-[#78716c]">
                  {t(locale, "guarantorRequiredPaysHint")}
                </p>
              ) : form.address_not_in_canada ? (
                <p className="mt-2 text-sm text-[#78716c]">
                  {t(locale, "validationGuarantorRequiredAbroad")}
                </p>
              ) : null}
              <label className="mt-3 flex items-center gap-2 text-sm text-[#292524]">
                <input
                  type="checkbox"
                  checked={
                    includeGuarantor ||
                    employmentRequiresGuarantor(form.employment_type)
                  }
                  disabled={employmentRequiresGuarantor(form.employment_type)}
                  onChange={(e) => setIncludeGuarantor(e.target.checked)}
                />
                {t(locale, "includeGuarantor")}
              </label>
              {(includeGuarantor ||
                employmentRequiresGuarantor(form.employment_type)) && (
                <div className="mt-4 space-y-3">
                  <div id="apply-field-guarantor_name">
                    <label className="block text-sm text-[#57534e]">
                      {t(locale, "guarantorName")}
                      <input
                        required
                        value={guarantor.name}
                        onChange={(e) => {
                          clearFieldError("guarantor_name");
                          setGuarantor((g) => ({ ...g, name: e.target.value }));
                        }}
                        className={inputClassFor("guarantor_name")}
                      />
                    </label>
                    {fieldHint("guarantor_name")}
                  </div>
                  <div id="apply-field-guarantor_email">
                  <label className="block text-sm text-[#57534e]">
                    {t(locale, "email")}
                    <input
                      type="email"
                      required
                      value={guarantor.email}
                      onChange={(e) => {
                        const value = e.target.value;
                        clearFieldError("guarantor_email");
                        setError(null);
                        setGuarantor((g) => ({ ...g, email: value }));
                        const code = validateEmailUniqueness(
                          value,
                          otherEmailsForGuarantor(validationInput())
                        );
                        if (code) setFieldValidation("guarantor_email", code);
                      }}
                      onBlur={() =>
                        setFieldValidation(
                          "guarantor_email",
                          validateEmailUniqueness(
                            guarantor.email,
                            otherEmailsForGuarantor(validationInput())
                          )
                        )
                      }
                      className={inputClassFor("guarantor_email")}
                    />
                    {fieldHint("guarantor_email")}
                  </label>
                  </div>
                  <div id="apply-field-guarantor_phone" className="block text-sm text-[#57534e]">
                    <span className="block">{t(locale, "guarantorPhone")}</span>
                    <PhoneField
                      locale={locale}
                      required
                      invalid={!!fieldErrors.guarantor_phone}
                      value={guarantor.phone}
                      onChange={(value) => {
                        clearFieldError("guarantor_phone");
                        setGuarantor((g) => ({ ...g, phone: value }));
                      }}
                    />
                    {fieldHint("guarantor_phone")}
                  </div>
                </div>
              )}
            </div>
            <StepAlert />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded bg-[#3d5a45] py-3.5 text-sm font-medium text-[#f4f1ec] transition hover:bg-[#334d3a] disabled:opacity-60"
            >
              {submitting ? t(locale, "loading") : t(locale, "continue")}
            </button>
          </form>
        </section>
      )}

      {step === "references" && (
        <section>
          <button
            type="button"
            onClick={backFromForm}
            className="mb-5 text-sm text-[#57534e] underline-offset-2 hover:underline"
          >
            ← {t(locale, "previousStep")}
          </button>
          <h2 className="mb-5 text-base font-medium text-[#292524]">
            {t(locale, "references")}
          </h2>
          <p className="mb-5 text-sm leading-relaxed text-[#78716c]">
            {t(
              locale,
              employmentRequiresIncome(form.employment_type)
                ? "referencesNote"
                : "referencesNoteNoIncome"
            )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (blockWithFieldErrors(incomeFieldErrors(form))) {
                setErrorStep("references");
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
                setErrorStep("references");
                return;
              }
              // guarantor_pays is chosen here (after housing); send back if contacts missing.
              if (employmentRequiresGuarantor(form.employment_type)) {
                setIncludeGuarantor(true);
                const guarantorErrors = housingFieldErrors({
                  ...validationInput(),
                  includeGuarantor: true,
                  guarantor,
                });
                if (Object.keys(guarantorErrors).length) {
                  applyFieldErrors(guarantorErrors);
                  setError(t(locale, "guarantorRequiredPaysHint"));
                  setErrorStep("housing");
                  persistProgress("housing");
                  setStep("housing");
                  const key = firstFieldErrorKey(guarantorErrors);
                  if (key) scrollToField(key);
                  return;
                }
              }
              setError(null);
              continueToStep("other");
            }}
            className="space-y-4"
          >
            {draftSession && (
              <StepIncomeUpload
                mode="member"
                locale={locale}
                applicationId={draftSession.applicationId}
                memberId={draftSession.memberId}
                uploadToken={draftSession.uploadToken}
                employmentType={form.employment_type}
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
                  if (employmentRequiresGuarantor(type)) {
                    setIncludeGuarantor(true);
                  }
                }}
                onDocumentsChange={setIncomeDocuments}
              />
            )}
            {employmentRequiresIncome(form.employment_type) && (
            <div id="apply-field-monthly_net_income">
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
              </label>
              {fieldHint("monthly_net_income")}
            </div>
            )}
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
                      clearFieldError("additional_income_kind");
                      clearFieldError("additional_monthly_net_income");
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
                    <div id="apply-field-additional_income_kind">
                      <label className="block text-sm text-[#57534e]">
                        {t(locale, "additionalIncomeKind")}
                        <select
                          required
                          value={form.additional_income_kind || "government_benefits"}
                          onChange={(e) => {
                            setField(
                              "additional_income_kind",
                              e.target.value as AdditionalIncomeKind
                            );
                            clearFieldError("additional_income_kind");
                          }}
                          className={inputClassFor("additional_income_kind")}
                        >
                          <option value="government_benefits">
                            {t(locale, "additionalIncomeGovernment")}
                          </option>
                          <option value="other">
                            {t(locale, "additionalIncomeOther")}
                          </option>
                        </select>
                      </label>
                      {fieldHint("additional_income_kind")}
                    </div>
                    <div id="apply-field-additional_monthly_net_income">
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
                            onChange={(e) => {
                              setField("additional_monthly_net_income", e.target.value);
                              clearFieldError("additional_monthly_net_income");
                            }}
                            className={`${inputClassFor("additional_monthly_net_income")} pl-7`}
                            placeholder="650"
                          />
                        </div>
                      </label>
                      {fieldHint("additional_monthly_net_income")}
                    </div>
                    <div ref={setAdditionalProofHost} />
                  </>
                ) : null}
              </div>
            ) : null}
            {employmentRequiresIncome(form.employment_type) && (
            <>
            <h3 className="pt-2 text-sm font-medium text-[#292524]">
              {t(locale, "incomeReferencesHeading")}
            </h3>
            <div id="apply-field-employer_name">
            <label className="block text-sm text-[#57534e]">
              {t(locale, "employerName")}
              <input
                type="text"
                required
                autoComplete="organization"
                value={form.employer_name}
                onChange={(e) => setField("employer_name", e.target.value)}
                className={inputClassFor("employer_name")}
              />
            </label>
            </div>
            <div id="apply-field-hr_name">
            <label className="block text-sm text-[#57534e]">
              {t(locale, "hrName")}
              <input
                type="text"
                required
                autoComplete="name"
                value={form.hr_name}
                onChange={(e) => setField("hr_name", e.target.value)}
                className={inputClassFor("hr_name")}
              />
            </label>
            </div>
            <div id="apply-field-hr_phone" className="block text-sm text-[#57534e]">
              <span className="block">{t(locale, "hrPhone")}</span>
              <PhoneField
                locale={locale}
                required
                invalid={!!fieldErrors.hr_phone}
                value={form.hr_phone}
                onChange={(value) => {
                  setField("hr_phone", value);
                  syncPhoneValidation(form.landlord_phone, value);
                }}
              />
              {fieldHint("hr_phone")}
            </div>
            </>
            )}
            <StepAlert />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded bg-[#3d5a45] py-3.5 text-sm font-medium text-[#f4f1ec] transition hover:bg-[#334d3a] disabled:opacity-60"
            >
              {submitting ? t(locale, "loading") : t(locale, "continue")}
            </button>
          </form>
        </section>
      )}

      {step === "other" && (
        <section>
          <button
            type="button"
            onClick={backFromForm}
            className="mb-5 text-sm text-[#57534e] underline-offset-2 hover:underline"
          >
            ← {t(locale, "previousStep")}
          </button>
          <h2 className="mb-5 text-base font-medium text-[#292524]">
            {t(locale, "otherInfo")}
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              continueToStep("review");
            }}
            className="space-y-4"
          >
            <label className="block text-sm text-[#57534e]">
              {t(locale, "referralSource")}
              <textarea
                required
                rows={3}
                value={form.referral_source}
                onChange={(e) => setField("referral_source", e.target.value)}
                className={inputClass}
              />
            </label>
            <StepAlert />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded bg-[#3d5a45] py-3.5 text-sm font-medium text-[#f4f1ec] transition hover:bg-[#334d3a] disabled:opacity-60"
            >
              {submitting ? t(locale, "loading") : t(locale, "continue")}
            </button>
          </form>
        </section>
      )}

      {step === "review" && selectedBuilding && selectedUnit && (
        <section>
          <button
            type="button"
            onClick={backFromForm}
            className="mb-5 text-sm text-[#57534e] underline-offset-2 hover:underline"
          >
            ← {t(locale, "previousStep")}
          </button>
          <h2 className="mb-2 text-base font-medium text-[#292524]">
            {t(locale, "review")}
          </h2>
          <p className="mb-5 text-sm leading-relaxed text-[#78716c]">
            {t(locale, "reviewNote")}
          </p>

          <h3 className="mb-2 text-sm font-medium text-[#292524]">
            {t(locale, "yourSelection")}
          </h3>
          <dl className="mb-5 divide-y divide-[#ebe5db] rounded border border-[#e7e0d5] bg-[#fffef9]">
            <div className="px-4 py-3">
              <dt className="text-[0.7rem] font-medium uppercase tracking-[0.12em] text-[#a8a29e]">
                {t(locale, "building")}
              </dt>
              <dd className="mt-1 font-medium text-[#292524]">
                {buildingLabel(selectedBuilding.name, selectedBuilding.address)}
              </dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[0.7rem] font-medium uppercase tracking-[0.12em] text-[#a8a29e]">
                {t(locale, "unit")}
              </dt>
              <dd className="mt-1 font-medium text-[#292524]">
                {selectedUnit.unit_number}
              </dd>
            </div>
          </dl>

          <dl className="mb-5 divide-y divide-[#ebe5db] rounded border border-[#e7e0d5] bg-[#fffef9]">
            <ReviewRow
              label={t(locale, "givenName")}
              value={form.given_name}
            />
            <ReviewRow
              label={t(locale, "familyName")}
              value={form.family_name}
            />
            <ReviewRow
              label={t(locale, "dateOfBirth")}
              value={form.date_of_birth}
            />
            <ReviewRow label={t(locale, "email")} value={form.email} />
            <ReviewRow label={t(locale, "phone")} value={form.phone} />
            <ReviewRow
              label={t(locale, "currentAddress")}
              value={form.current_address}
            />
            <ReviewRow
              label={t(locale, "addressLivedHere")}
              value={formatAddressDateRange(
                locale,
                form.current_address_lived_from,
                form.still_at_current_address ? null : form.current_address_lived_to
              )}
            />
            <ReviewRow
              label={t(locale, "housingStatus")}
              value={
                form.housing_status === "own_home"
                  ? t(locale, "housingOwnHome")
                  : t(locale, "housingRenting")
              }
            />
            {form.housing_status === "renting" ? (
              <>
            <ReviewRow
              label={t(locale, "landlordName")}
              value={form.landlord_name}
            />
            <ReviewRow
              label={t(locale, "landlordPhone")}
              value={form.landlord_phone}
            />
            <ReviewRow
              label={t(locale, "leaseInName")}
              value={
                form.lease_in_name === null
                  ? ""
                  : form.lease_in_name
                    ? t(locale, "yes")
                    : t(locale, "no")
              }
            />
              </>
            ) : null}
            {form.address_not_in_canada && (
              <ReviewRow
                label={t(locale, "addressNotInCanada")}
                value={t(locale, "yes")}
              />
            )}
            {form.previous_address && (
              <ReviewRow
                label={t(locale, "previousAddress")}
                value={form.previous_address}
              />
            )}
            {form.previous_address && (
              <ReviewRow
                label={t(locale, "addressLivedHere")}
                value={formatAddressDateRange(
                  locale,
                  form.previous_address_lived_from,
                  form.previous_address_lived_to
                )}
              />
            )}
            {form.housing_status === "renting" &&
              form.previous_address &&
              (form.no_previous_landlord_contact ? (
                <ReviewRow
                  label={t(locale, "previousLandlordName")}
                  value={t(locale, "previousLandlordNoneNoted")}
                />
              ) : (
                <>
                  <ReviewRow
                    label={t(locale, "previousLandlordName")}
                    value={form.previous_landlord_name}
                  />
                  <ReviewRow
                    label={t(locale, "previousLandlordPhone")}
                    value={form.previous_landlord_phone}
                  />
                </>
              ))}
            <ReviewRow
              label={t(locale, "moveInDate")}
              value={form.move_in_date}
            />
            <ReviewRow
              label={t(locale, "employmentType")}
              value={t(locale, employmentTypeMessageKey(form.employment_type))}
            />
            {employmentRequiresIncome(form.employment_type) && (
              <>
            <ReviewRow
              label={t(locale, "monthlyNetIncome")}
              value={formatMonthlyNetIncome(locale, form.monthly_net_income)}
            />
            {form.include_additional_income && form.additional_income_kind ? (
              <>
                <ReviewRow
                  label={t(locale, "additionalIncomeKind")}
                  value={t(
                    locale,
                    form.additional_income_kind === "government_benefits"
                      ? "additionalIncomeGovernment"
                      : "additionalIncomeOther"
                  )}
                />
                <ReviewRow
                  label={t(locale, "additionalMonthlyNetIncome")}
                  value={formatMonthlyNetIncome(
                    locale,
                    form.additional_monthly_net_income
                  )}
                />
              </>
            ) : null}
            <ReviewRow label={t(locale, "employerName")} value={form.employer_name} />
            <ReviewRow label={t(locale, "hrName")} value={form.hr_name} />
            <ReviewRow label={t(locale, "hrPhone")} value={form.hr_phone} />
              </>
            )}
            <ReviewRow
              label={t(locale, "referralSource")}
              value={form.referral_source}
            />
            {form.renting_with_others &&
              roommates
                .filter((r) => r.name.trim() && r.email.trim())
                .map((roommate, index) => (
                  <ReviewRow
                    key={`${roommate.email}-${index}`}
                    label={`${t(locale, "roommateName")} ${index + 1}`}
                    value={`${roommate.name} (${roommate.email})`}
                  />
                ))}
            {includeGuarantor && (
              <ReviewRow
                label={t(locale, "guarantorName")}
                value={`${guarantor.name} (${guarantor.email}, ${guarantor.phone})`}
              />
            )}
          </dl>

          <CreditConsentSection
            locale={locale}
            signed={consent?.signed === true}
            signing={consentSigning}
            error={consentError}
            onSign={(png) => void handleConsentSign(png)}
          />

          <StepAlert />
          <form onSubmit={handleSubmit}>
            <button
              type="submit"
              disabled={submitting || !consentSatisfied}
              className="w-full rounded bg-[#3d5a45] py-3.5 text-sm font-medium text-[#f4f1ec] transition hover:bg-[#334d3a] disabled:opacity-60"
            >
              {submitting ? t(locale, "loading") : t(locale, "submit")}
            </button>
            {!consentSatisfied && !consentError ? (
              <p className="mt-2 text-center text-xs text-[#78716c]">
                {t(locale, "consentRequiredToSubmit")}
              </p>
            ) : null}
          </form>
        </section>
      )}

      {step === "done" && submittedApplicationId !== null && (
        <section className="rounded border border-[#c9dcc9] bg-[#f6faf6] px-6 py-8 text-center">
          <h2 className="text-lg font-semibold text-[#1a3d22]">
            {t(locale, "successTitle")}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#3d5a45]">
            {t(locale, "successBody")}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#57534e]">
            {t(locale, "successEditHint")}
          </p>
          <p className="mt-5 text-sm text-[#57534e]">
            {t(locale, "applicationId")}:{" "}
            <span className="font-medium text-[#292524]">#{submittedApplicationId}</span>
          </p>
        </section>
      )}

      {previousLandlordConfirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="previous-landlord-confirm-title"
        >
          <div className="w-full max-w-md rounded-lg border border-[#e7e0d5] bg-white p-5 shadow-lg">
            <h3
              id="previous-landlord-confirm-title"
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
                className="w-full rounded bg-[#3d5a45] py-3 text-sm font-medium text-[#f4f1ec] transition hover:bg-[#334d3a]"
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
    </main>
  );
}
