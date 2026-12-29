import type { Application, ApplicationUpdate } from "./api";

function text(value: string | null | undefined): string {
  return value ?? "";
}

function numberText(value: number | null | undefined): string {
  return value ? String(value) : "";
}

/** Map a saved application back onto the apply form's fields. */
export function applicationToFormFields(app: Application) {
  return {
    given_name: text(app.given_name),
    family_name: text(app.family_name),
    date_of_birth: text(app.date_of_birth),
    email: text(app.email),
    phone: text(app.phone),
    current_address: text(app.current_address),
    current_apartment: text(app.current_apartment),
    current_place_id: text(app.current_place_id),
    address_not_in_canada: Boolean(app.address_not_in_canada),
    previous_address: text(app.previous_address),
    previous_apartment: text(app.previous_apartment),
    previous_place_id: text(app.previous_place_id),
    current_address_lived_from: text(app.current_address_lived_from),
    current_address_lived_to: text(app.current_address_lived_to),
    still_at_current_address: !app.current_address_lived_to,
    previous_address_lived_from: text(app.previous_address_lived_from),
    previous_address_lived_to: text(app.previous_address_lived_to),
    housing_status:
      app.housing_status === "own_home" ? ("own_home" as const) : ("renting" as const),
    lease_in_name: app.lease_in_name,
    move_in_date: text(app.move_in_date),
    renting_with_others: app.renting_with_others,
    landlord_name: text(app.landlord_name),
    landlord_phone: text(app.landlord_phone),
    previous_landlord_name: text(app.previous_landlord_name),
    previous_landlord_phone: text(app.previous_landlord_phone),
    no_previous_landlord_contact: Boolean(app.no_previous_landlord_contact),
    hr_name: text(app.hr_name),
    employer_name: text(app.employer_name),
    hr_phone: text(app.hr_phone),
    employment_type: app.employment_type || "employed",
    monthly_net_income: numberText(app.monthly_net_income),
    include_additional_income: Boolean(app.additional_income_kind),
    additional_income_kind: text(app.additional_income_kind),
    additional_monthly_net_income: numberText(app.additional_monthly_net_income),
    referral_source: text(app.referral_source),
    facebook_url: text(app.facebook_url),
    linkedin_url: text(app.linkedin_url),
  };
}

/**
 * JSON drops `undefined`, so a field the applicant emptied would keep its old
 * saved value. Send null instead so the server clears it.
 */
export function clearEmptiedFields(payload: ApplicationUpdate): ApplicationUpdate {
  return Object.fromEntries(
    Object.entries(payload).map(([key, value]) => [key, value === undefined ? null : value])
  ) as ApplicationUpdate;
}
