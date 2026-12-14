/** Client-side apply form validation (FR/EN messages via i18n keys). */

import {
  isValidPhone,
  normalizePhoneDigits,
} from "./phoneValidation";
import {
  EmploymentType,
  employmentAllowsAdditionalIncome,
  employmentRequiresGuarantor,
  employmentSkipsIncomeReferences,
  parseMonthlyNetIncome,
} from "./incomeUpload";
import {
  canadianAddressHasCivic,
  hasCanadianPostal,
  isPickedCanadianAddress,
} from "./canadianPostal";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ApplyValidationCode =
  | "move_in_too_soon"
  | "move_in_before_available"
  | "invalid_email"
  | "duplicate_email"
  | "invalid_phone"
  | "landlord_hr_same_phone"
  | "required"
  | "address_date_required"
  | "invalid_address_date_range"
  | "address_date_in_future"
  | "address_dates_chain"
  | "date_of_birth_invalid"
  | "date_of_birth_underage"
  | "guarantor_required_abroad"
  | "guarantor_address_not_quebec"
  | "guarantor_required_pays"
  | "pick_google_address"
  | "address_missing_street_number"
  | "invite_email_mismatch";

export type ApplyFormStep =
  | "contact"
  | "documents"
  | "personal"
  | "addresses"
  | "housing"
  | "references"
  | "other";

export type AddressDatesInput = {
  current_address: string;
  current_address_lived_from: string;
  current_address_lived_to: string;
  still_at_current_address: boolean;
  previous_address: string;
  previous_address_lived_from: string;
  previous_address_lived_to: string;
  lease_in_name: boolean | null;
  require_lease_in_name?: boolean;
  landlord_name?: string;
  landlord_phone?: string;
  previous_landlord_name?: string;
  previous_landlord_phone?: string;
  /** Applicant confirmed they have no previous landlord contact to give. */
  no_previous_landlord_contact?: boolean;
  /** Primary + roommate collect landlords; guarantors pass false. Default true. */
  require_landlord?: boolean;
  /** Primary + roommate must pick Google (or postal). Guarantors pass false. Default true. */
  require_google_pick?: boolean;
  current_place_id?: string;
  previous_place_id?: string;
  address_not_in_canada?: boolean;
};

export type ApplyValidationInput = {
  move_in_date: string;
  unit_earliest_move_in?: string | null;
  unit_available_date?: string | null;
  email: string;
  date_of_birth?: string;
  roommates: { email: string }[];
  includeGuarantor: boolean;
  guarantor: { name: string; email: string; phone: string } | null;
  address_not_in_canada?: boolean;
  phone: string;
  landlord_name: string;
  landlord_phone: string;
  previous_landlord_name: string;
  previous_landlord_phone: string;
  no_previous_landlord_contact?: boolean;
  hr_name: string;
  employer_name: string;
  hr_phone: string;
  employment_type: EmploymentType;
  monthly_net_income: string;
  additional_income_kind?: string;
  additional_monthly_net_income?: string;
  include_additional_income?: boolean;
} & AddressDatesInput;

function localDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Latest DOB (YYYY-MM-DD) that makes the person at least 18 today (local calendar). */
export function adultMaxDateOfBirthString(today = localDateString()): string {
  const [y, m, d] = today.split("-").map(Number);
  return `${y - 18}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function validateDateOfBirth(
  value: string,
  today = localDateString()
): ApplyValidationCode | null {
  const trimmed = value.trim();
  if (!trimmed) return "required";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return "date_of_birth_invalid";
  const [y, m, d] = trimmed.split("-").map(Number);
  const dob = new Date(y, m - 1, d);
  if (
    Number.isNaN(dob.getTime()) ||
    dob.getFullYear() !== y ||
    dob.getMonth() !== m - 1 ||
    dob.getDate() !== d
  ) {
    return "date_of_birth_invalid";
  }
  if (trimmed > today) return "date_of_birth_invalid";
  if (trimmed > adultMaxDateOfBirthString(today)) return "date_of_birth_underage";
  return null;
}

function tomorrowDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Inventory strings meaning no future availability floor (e.g. Excel “immédiatement”). */
export function isImmediateAvailability(raw: string | null | undefined): boolean {
  if (!raw?.trim()) return false;
  const normalized = raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (
    normalized === "immediatement" ||
    normalized === "immediately" ||
    normalized === "immediate" ||
    normalized === "maintenant" ||
    normalized === "now" ||
    normalized === "asap"
  ) {
    return true;
  }
  return normalized.includes("immediatement") || normalized.includes("immediately");
}

/** Parse inventory available_date when stored as YYYY-MM-DD. */
export function parseUnitAvailableDate(raw: string | null | undefined): string | null {
  if (!raw?.trim() || isImmediateAvailability(raw)) return null;
  const text = raw.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

export type MoveInUnitContext = {
  earliest_move_in_date?: string | null;
  available_date?: string | null;
};

/** Prefer API-computed earliest_move_in_date; fall back to client parse of available_date. */
export function unitEarliestMoveIn(unit: MoveInUnitContext | null | undefined): string {
  if (unit?.earliest_move_in_date) return unit.earliest_move_in_date;
  return earliestMoveInDate(unit?.available_date ?? null);
}

/** Earliest allowed move-in: max(tomorrow, unit available date). */
export function earliestMoveInDate(availableDate?: string | null): string {
  const tomorrow = tomorrowDateString();
  const parsed = parseUnitAvailableDate(availableDate ?? null);
  if (!parsed) return tomorrow;
  return parsed > tomorrow ? parsed : tomorrow;
}

export function moveInValidationCode(
  moveIn: string,
  unit: MoveInUnitContext | null | undefined
): ApplyValidationCode | null {
  if (!moveIn) return null;
  const earliest = unitEarliestMoveIn(unit);
  if (moveIn >= earliest) return null;
  const parsed = parseUnitAvailableDate(unit?.available_date ?? null);
  if (parsed && parsed > localDateString()) {
    return "move_in_before_available";
  }
  return "move_in_too_soon";
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

/** Earliest allowed move-in is tomorrow, or unit available date when later. */
export function isMoveInDateValid(
  moveIn: string,
  unit: MoveInUnitContext | null | undefined
): boolean {
  if (!moveIn) return false;
  return moveIn >= unitEarliestMoveIn(unit);
}

export function validateEmailFormat(email: string): ApplyValidationCode | null {
  const trimmed = email.trim();
  if (!trimmed) return null;
  return isValidEmail(trimmed) ? null : "invalid_email";
}

export function validatePhoneFormat(phone: string): ApplyValidationCode | null {
  const trimmed = phone.trim();
  if (!trimmed) return null;
  return isValidPhone(trimmed) ? null : "invalid_phone";
}

export function validatePhones(
  landlordPhone: string,
  hrPhone: string
): ApplyValidationCode | null {
  const landlordFormat = validatePhoneFormat(landlordPhone);
  if (landlordFormat) return landlordFormat;
  const hrFormat = validatePhoneFormat(hrPhone);
  if (hrFormat) return hrFormat;
  const landlord = normalizePhoneDigits(landlordPhone);
  const hr = normalizePhoneDigits(hrPhone);
  if (landlord && hr && landlord === hr) {
    return "landlord_hr_same_phone";
  }
  return null;
}

function filledRoommateEmails(roommates: { email: string }[]): string[] {
  return roommates.map((r) => r.email.trim().toLowerCase()).filter(Boolean);
}

export function validateEmailUniqueness(
  email: string,
  otherEmails: string[]
): ApplyValidationCode | null {
  const formatError = validateEmailFormat(email);
  if (formatError) return formatError;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const others = otherEmails.map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (others.includes(normalized)) return "duplicate_email";
  return null;
}

export function otherEmailsForPrimary(
  input: ApplyValidationInput
): string[] {
  const others = filledRoommateEmails(input.roommates);
  if (input.includeGuarantor && input.guarantor?.email) {
    others.push(input.guarantor.email.trim().toLowerCase());
  }
  return others;
}

export function otherEmailsForRoommate(
  input: ApplyValidationInput,
  roommateIndex: number
): string[] {
  const others = [input.email.trim().toLowerCase()];
  input.roommates.forEach((roommate, index) => {
    if (index === roommateIndex) return;
    const email = roommate.email.trim().toLowerCase();
    if (email) others.push(email);
  });
  if (input.includeGuarantor && input.guarantor?.email) {
    others.push(input.guarantor.email.trim().toLowerCase());
  }
  return others;
}

export function otherEmailsForGuarantor(input: ApplyValidationInput): string[] {
  const others = [input.email.trim().toLowerCase(), ...filledRoommateEmails(input.roommates)];
  return others;
}

export function validatePersonalStep(email: string): ApplyValidationCode | null {
  return validateEmailFormat(email);
}

export function validateHousingStep(
  input: Pick<
    ApplyValidationInput,
    | "move_in_date"
    | "unit_earliest_move_in"
    | "unit_available_date"
    | "email"
    | "roommates"
    | "includeGuarantor"
    | "guarantor"
  >
): ApplyValidationCode | null {
  if (!input.move_in_date.trim()) {
    return "required";
  }
  const moveInError = moveInValidationCode(input.move_in_date, {
    earliest_move_in_date: input.unit_earliest_move_in,
    available_date: input.unit_available_date,
  });
  if (moveInError) return moveInError;

  const primaryError = validateEmailFormat(input.email);
  if (primaryError) return primaryError;

  const emails = [input.email.trim().toLowerCase()];
  for (const roommate of input.roommates) {
    const email = roommate.email.trim();
    if (!email) continue;
    if (!isValidEmail(email)) return "invalid_email";
    emails.push(email.toLowerCase());
  }
  if (input.includeGuarantor && input.guarantor) {
    const email = input.guarantor.email.trim();
    if (!input.guarantor.name.trim()) return "required";
    if (!email) return "required";
    if (!isValidEmail(email)) return "invalid_email";
    emails.push(email.toLowerCase());
    if (!input.guarantor.phone.trim()) return "required";
  }
  if (new Set(emails).size !== emails.length) {
    return "duplicate_email";
  }

  return null;
}

export function validateReferencesStep(
  landlordPhone: string,
  hrPhone: string
): ApplyValidationCode | null {
  return validatePhones(landlordPhone, hrPhone);
}

export function addressFieldErrors(fields: AddressDatesInput): ApplyFieldErrors {
  const errors: ApplyFieldErrors = {};
  const today = localDateString();
  const requireLandlord = fields.require_landlord !== false;

  const requireGooglePick = fields.require_google_pick !== false;

  if (!fields.current_address.trim()) {
    errors.current_address = "required";
  } else if (
    requireGooglePick &&
    !fields.address_not_in_canada &&
    !canadianAddressHasCivic(fields.current_address) &&
    (isPickedCanadianAddress(fields.current_address, fields.current_place_id) ||
      hasCanadianPostal(fields.current_address))
  ) {
    // Route-level Google pick (with or without place_id after a rejected details call).
    errors.current_address = "address_missing_street_number";
  } else if (
    requireGooglePick &&
    !fields.address_not_in_canada &&
    !isPickedCanadianAddress(fields.current_address, fields.current_place_id)
  ) {
    errors.current_address = "pick_google_address";
  }

  const currentFrom = fields.current_address_lived_from.trim();
  const currentTo = fields.still_at_current_address
    ? ""
    : fields.current_address_lived_to.trim();

  if (!currentFrom) {
    errors.current_address_lived_from = "address_date_required";
  } else if (currentFrom > today) {
    errors.current_address_lived_from = "address_date_in_future";
  }

  if (!fields.still_at_current_address && !currentTo) {
    errors.current_address_lived_to = "address_date_required";
  } else if (currentTo) {
    if (currentFrom && currentFrom > currentTo) {
      errors.current_address_lived_from = "invalid_address_date_range";
      errors.current_address_lived_to = "invalid_address_date_range";
    } else if (currentTo > today) {
      errors.current_address_lived_to = "address_date_in_future";
    }
  }

  if (requireLandlord) {
    const landlordName = (fields.landlord_name ?? "").trim();
    const landlordPhone = (fields.landlord_phone ?? "").trim();
    if (!landlordName) {
      errors.landlord_name = "required";
    }
    if (!landlordPhone) {
      errors.landlord_phone = "required";
    } else {
      const landlordFormat = validatePhoneFormat(landlordPhone);
      if (landlordFormat) errors.landlord_phone = landlordFormat;
    }
  }

  if (fields.require_lease_in_name !== false && fields.lease_in_name === null) {
    errors.lease_in_name = "required";
  }

  const previousText = fields.previous_address.trim();
  if (previousText) {
    if (
      requireGooglePick &&
      !fields.address_not_in_canada &&
      !canadianAddressHasCivic(previousText) &&
      (isPickedCanadianAddress(previousText, fields.previous_place_id) ||
        hasCanadianPostal(previousText))
    ) {
      errors.previous_address = "address_missing_street_number";
    } else if (
      requireGooglePick &&
      !fields.address_not_in_canada &&
      !isPickedCanadianAddress(previousText, fields.previous_place_id)
    ) {
      errors.previous_address = "pick_google_address";
    }
    const previousFrom = fields.previous_address_lived_from.trim();
    const previousTo = fields.previous_address_lived_to.trim();
    if (!previousFrom) {
      errors.previous_address_lived_from = "address_date_required";
    }
    if (!previousTo) {
      errors.previous_address_lived_to = "address_date_required";
    }
    if (previousFrom && previousTo) {
      if (previousFrom > previousTo) {
        errors.previous_address_lived_from = "invalid_address_date_range";
        errors.previous_address_lived_to = "invalid_address_date_range";
      }
      if (previousFrom > today) {
        errors.previous_address_lived_from = "address_date_in_future";
      }
      if (previousTo > today) {
        errors.previous_address_lived_to = "address_date_in_future";
      }
      if (currentFrom && previousTo > currentFrom) {
        errors.previous_address_lived_to = "address_dates_chain";
      }
    }
    if (requireLandlord && !fields.no_previous_landlord_contact) {
      const previousLandlordName = (fields.previous_landlord_name ?? "").trim();
      const previousLandlordPhone = (fields.previous_landlord_phone ?? "").trim();
      // Both empty: soft confirm in the form UI (not a hard field error).
      // Partial fill still requires a complete contact.
      if (previousLandlordName || previousLandlordPhone) {
        if (!previousLandlordName) {
          errors.previous_landlord_name = "required";
        }
        if (!previousLandlordPhone) {
          errors.previous_landlord_phone = "required";
        } else {
          const previousLandlordFormat = validatePhoneFormat(previousLandlordPhone);
          if (previousLandlordFormat) {
            errors.previous_landlord_phone = previousLandlordFormat;
          }
        }
      }
    }
  } else if (
    fields.previous_address_lived_from.trim() ||
    fields.previous_address_lived_to.trim()
  ) {
    errors.previous_address_lived_from = "invalid_address_date_range";
    errors.previous_address_lived_to = "invalid_address_date_range";
  }

  return errors;
}

export function validateAddressesStep(
  fields: AddressDatesInput
): ApplyValidationCode | null {
  return firstFieldErrorCode(addressFieldErrors(fields));
}

/** True when previous address is set but previous landlord contact is empty. */
export function needsPreviousLandlordContactConfirm(
  fields: AddressDatesInput
): boolean {
  const requireLandlord = fields.require_landlord !== false;
  if (!requireLandlord || fields.no_previous_landlord_contact) {
    return false;
  }
  if (!(fields.previous_address ?? "").trim()) {
    return false;
  }
  const name = (fields.previous_landlord_name ?? "").trim();
  const phone = (fields.previous_landlord_phone ?? "").trim();
  return !name && !phone;
}

export function stepForValidationCode(code: ApplyValidationCode): ApplyFormStep {
  switch (code) {
    case "move_in_too_soon":
    case "move_in_before_available":
    case "invalid_email":
    case "duplicate_email":
      return "housing";
    case "landlord_hr_same_phone":
      return "references";
    case "guarantor_required_pays":
      return "housing";
    case "required":
    case "address_date_required":
    case "invalid_address_date_range":
    case "address_date_in_future":
    case "address_dates_chain":
    case "pick_google_address":
    case "address_missing_street_number":
      return "addresses";
    default:
      return "personal";
  }
}

export function findFirstValidationIssue(
  input: ApplyValidationInput
): { code: ApplyValidationCode; step: ApplyFormStep } | null {
  if (input.date_of_birth !== undefined) {
    const dob = validateDateOfBirth(input.date_of_birth);
    if (dob) return { code: dob, step: "personal" };
  }

  const personal = validatePersonalStep(input.email);
  if (personal) return { code: personal, step: "contact" };

  // Phone is required on the contact step (blank is not OK here).
  if (!input.phone.trim()) {
    return { code: "required", step: "contact" };
  }
  const applicantPhone = validatePhoneFormat(input.phone);
  if (applicantPhone) return { code: applicantPhone, step: "contact" };

  const addresses = validateAddressesStep(input);
  if (addresses) return { code: addresses, step: "addresses" };

  const housing = validateHousingStep(input);
  if (housing) return { code: housing, step: "housing" };

  if (
    employmentRequiresGuarantor(input.employment_type) &&
    !input.includeGuarantor
  ) {
    return { code: "guarantor_required_pays", step: "housing" };
  }

  if (input.includeGuarantor) {
    const g = input.guarantor;
    if (!g?.name?.trim() || !g.email?.trim() || !g.phone?.trim()) {
      return { code: "required", step: "housing" };
    }
  }

  if (input.includeGuarantor && input.guarantor?.phone) {
    const guarantorPhone = validatePhoneFormat(input.guarantor.phone);
    if (guarantorPhone) return { code: guarantorPhone, step: "housing" };
  }

  const incomeCode = firstFieldErrorCode(incomeFieldErrors(input));
  if (incomeCode) return { code: incomeCode, step: "references" };

  return null;
}

export function validateApplyForm(input: ApplyValidationInput): ApplyValidationCode | null {
  return findFirstValidationIssue(input)?.code ?? null;
}

export type ApplyFieldErrors = Partial<Record<string, ApplyValidationCode>>;

/** Mark every housing field that fails validation (for Continue + mobile). */
export function housingFieldErrors(
  input: Pick<
    ApplyValidationInput,
    | "move_in_date"
    | "unit_earliest_move_in"
    | "unit_available_date"
    | "email"
    | "roommates"
    | "includeGuarantor"
    | "guarantor"
    | "phone"
    | "address_not_in_canada"
    | "employment_type"
  >
): ApplyFieldErrors {
  const errors: ApplyFieldErrors = {};

  if (
    employmentRequiresGuarantor(input.employment_type) &&
    !input.includeGuarantor
  ) {
    errors.guarantor = "guarantor_required_pays";
  }

  if (input.includeGuarantor) {
    const g = input.guarantor;
    if (!g?.name?.trim()) {
      errors.guarantor_name = "required";
    }
    if (!g?.email?.trim()) {
      errors.guarantor_email = "required";
    }
    if (!g?.phone?.trim()) {
      errors.guarantor_phone = "required";
    }
  }

  if (!input.move_in_date.trim()) {
    errors.move_in_date = "required";
  } else {
    const moveInError = moveInValidationCode(input.move_in_date, {
      earliest_move_in_date: input.unit_earliest_move_in,
      available_date: input.unit_available_date,
    });
    if (moveInError) errors.move_in_date = moveInError;
  }

  const emailFields: { key: string; email: string }[] = [
    { key: "email", email: input.email },
  ];
  input.roommates.forEach((roommate, index) => {
    emailFields.push({ key: `roommate_email_${index}`, email: roommate.email });
  });
  if (input.includeGuarantor && input.guarantor) {
    emailFields.push({ key: "guarantor_email", email: input.guarantor.email });
  }

  const seen = new Map<string, string[]>();
  for (const { key, email } of emailFields) {
    const trimmed = email.trim();
    if (!trimmed) continue;
    if (!isValidEmail(trimmed)) {
      errors[key] = "invalid_email";
      continue;
    }
    const normalized = trimmed.toLowerCase();
    const keys = seen.get(normalized) ?? [];
    keys.push(key);
    seen.set(normalized, keys);
  }
  for (const keys of Array.from(seen.values())) {
    if (keys.length > 1) {
      for (const key of keys) {
        errors[key] = "duplicate_email";
      }
    }
  }

  if (input.includeGuarantor && input.guarantor?.phone) {
    const guarantorPhoneError = validatePhoneFormat(input.guarantor.phone);
    if (guarantorPhoneError) errors.guarantor_phone = guarantorPhoneError;
  }

  return errors;
}

export function referencesFieldErrors(
  landlordPhone: string,
  hrPhone: string
): ApplyFieldErrors {
  const errors: ApplyFieldErrors = {};
  const landlordFormat = validatePhoneFormat(landlordPhone);
  if (landlordFormat) errors.landlord_phone = landlordFormat;
  const hrFormat = validatePhoneFormat(hrPhone);
  if (hrFormat) errors.hr_phone = hrFormat;
  if (Object.keys(errors).length > 0) return errors;
  const same = validatePhones(landlordPhone, hrPhone);
  if (!same) return {};
  return { landlord_phone: same, hr_phone: same };
}

export function incomeFieldErrors(
  fields: Pick<
    ApplyValidationInput,
    | "monthly_net_income"
    | "employer_name"
    | "hr_name"
    | "hr_phone"
    | "landlord_phone"
    | "employment_type"
    | "additional_income_kind"
    | "additional_monthly_net_income"
    | "include_additional_income"
  >
): ApplyFieldErrors {
  if (employmentSkipsIncomeReferences(fields.employment_type)) {
    return {};
  }
  const errors: ApplyFieldErrors = {};
  if (!parseMonthlyNetIncome(fields.monthly_net_income)) {
    errors.monthly_net_income = "required";
  }
  if (!fields.employer_name.trim()) {
    errors.employer_name = "required";
  }
  if (!fields.hr_name.trim()) {
    errors.hr_name = "required";
  }
  if (!fields.hr_phone.trim()) {
    errors.hr_phone = "required";
  } else {
    const hrFormat = validatePhoneFormat(fields.hr_phone);
    if (hrFormat) errors.hr_phone = hrFormat;
  }
  // Same-phone check once both numbers exist (landlord collected on addresses).
  if (!errors.hr_phone && fields.landlord_phone.trim()) {
    const same = validatePhones(fields.landlord_phone, fields.hr_phone);
    if (same) {
      errors.hr_phone = same;
    }
  }

  if (
    employmentAllowsAdditionalIncome(fields.employment_type) &&
    fields.include_additional_income
  ) {
    const kind = (fields.additional_income_kind ?? "").trim();
    const amount = parseMonthlyNetIncome(fields.additional_monthly_net_income ?? "");
    if (!kind) {
      errors.additional_income_kind = "required";
    }
    if (!amount) {
      errors.additional_monthly_net_income = "required";
    }
  }

  return errors;
}

export function personalFieldErrors(
  email: string,
  phone?: string,
  dateOfBirth?: string
): ApplyFieldErrors {
  const errors: ApplyFieldErrors = {};
  if (dateOfBirth !== undefined) {
    const dobCode = validateDateOfBirth(dateOfBirth);
    if (dobCode) errors.date_of_birth = dobCode;
  }
  const emailCode = validatePersonalStep(email);
  if (emailCode) errors.email = emailCode;
  if (phone !== undefined) {
    // Empty must be required — validatePhoneFormat treats blank as OK (optional elsewhere).
    if (!phone.trim()) {
      errors.phone = "required";
    } else {
      const phoneCode = validatePhoneFormat(phone);
      if (phoneCode) errors.phone = phoneCode;
    }
  }
  return errors;
}

/** Banner text listing each field error so Continué isn't a blank "Validation failed". */
export function describeApplyFieldErrors(
  errors: ApplyFieldErrors,
  labelFor: (field: string) => string,
  messageFor: (code: ApplyValidationCode) => string
): string {
  const parts: string[] = [];
  for (const [field, code] of Object.entries(errors)) {
    if (!code) continue;
    parts.push(`${labelFor(field)} — ${messageFor(code)}`);
  }
  return parts.join("\n");
}

export function firstFieldErrorKey(errors: ApplyFieldErrors): string | null {
  const keys = Object.keys(errors);
  return keys.length ? keys[0] : null;
}

export function firstFieldErrorCode(errors: ApplyFieldErrors): ApplyValidationCode | null {
  const key = firstFieldErrorKey(errors);
  return key ? errors[key] ?? null : null;
}
