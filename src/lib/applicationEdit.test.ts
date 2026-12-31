import { describe, expect, it } from "vitest";
import type { Application } from "./api";
import { applicationToFormFields, clearEmptiedFields } from "./applicationEdit";

const saved = {
  id: 1,
  given_name: "Jean",
  email: "jean@example.com",
  current_address_lived_to: null,
  housing_status: "own_home",
  lease_in_name: false,
  renting_with_others: false,
  employment_type: "guarantor_pays",
  monthly_net_income: 0,
  additional_income_kind: "other",
  additional_monthly_net_income: 250.5,
} as unknown as Application;

describe("applicationToFormFields", () => {
  it("restores saved answers", () => {
    const form = applicationToFormFields(saved);
    expect(form.given_name).toBe("Jean");
    expect(form.housing_status).toBe("own_home");
    expect(form.still_at_current_address).toBe(true);
    expect(form.renting_with_others).toBe(false);
    expect(form.employment_type).toBe("guarantor_pays");
    expect(form.monthly_net_income).toBe("");
    expect(form.include_additional_income).toBe(true);
    expect(form.additional_monthly_net_income).toBe("250.5");
    expect(form.previous_address).toBe("");
  });

  it("notices when the applicant has left the current address", () => {
    const form = applicationToFormFields({ ...saved, current_address_lived_to: "2026-10-01" });
    expect(form.still_at_current_address).toBe(false);
  });
});

describe("clearEmptiedFields", () => {
  it("turns undefined into null and keeps everything else", () => {
    expect(
      clearEmptiedFields({ previous_address: undefined, given_name: "Jean", lease_in_name: false })
    ).toEqual({ previous_address: null, given_name: "Jean", lease_in_name: false });
  });
});
