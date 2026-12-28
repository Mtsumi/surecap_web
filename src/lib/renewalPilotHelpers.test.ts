import { describe, expect, it } from "vitest";
import type { AdminUser } from "./adminApi";
import {
  deriveTenantAnswer,
  formatActivityDateTime,
  formatVisitDateTime,
  parseActivityTimestamp,
  showsRenewalVisitsSwitch,
  type RenewalActivityEvent,
  type RenewalActivityFile,
} from "./renewalPilotHelpers";

const baseUser = (over: Partial<AdminUser>): AdminUser => ({
  id: 11,
  email: "pilot.user@example.test",
  display_name: "Pilot User",
  is_super_admin: false,
  active: true,
  must_change_password: false,
  maintenance_role: null,
  janitor_building_ids: null,
  extra_maintenance_roles: null,
  login_emails: null,
  created_at: "",
  updated_at: "",
  ...over,
});

const event = (
  over: Partial<RenewalActivityEvent> & Pick<RenewalActivityEvent, "id">
): RenewalActivityEvent => ({
  from_status: "LR",
  to_status: "RC",
  note: "Made-up note",
  actor_admin_user_id: 11,
  actor_name: "Pilot User",
  created_at: "2026-12-21T18:00:00+00:00",
  ...over,
});

const file = (
  over: Partial<RenewalActivityFile> & Pick<RenewalActivityFile, "id">
): RenewalActivityFile => ({
  kind: "letter_delivery_proof",
  original_filename: "proof.jpg",
  content_type: "image/jpeg",
  byte_size: 1200,
  uploaded_at: "2026-12-20T15:00:00+00:00",
  uploaded_by_id: 11,
  uploaded_by_name: "Pilot User",
  ...over,
});

describe("showsRenewalVisitsSwitch", () => {
  it("shows the switch for an active property administrator", () => {
    expect(
      showsRenewalVisitsSwitch(
        baseUser({ maintenance_role: "property_administrator" })
      )
    ).toBe(true);
  });

  it("treats legacy janitor as a property administrator", () => {
    expect(
      showsRenewalVisitsSwitch(baseUser({ maintenance_role: "janitor" }))
    ).toBe(true);
  });

  it("shows the switch when property administrator is an extra role", () => {
    expect(
      showsRenewalVisitsSwitch(
        baseUser({
          maintenance_role: "worker",
          extra_maintenance_roles: ["property_administrator"],
        })
      )
    ).toBe(true);
  });

  it("hides the switch for super admins, inactive users, and other roles", () => {
    expect(
      showsRenewalVisitsSwitch(
        baseUser({
          is_super_admin: true,
          maintenance_role: "property_administrator",
        })
      )
    ).toBe(false);
    expect(
      showsRenewalVisitsSwitch(
        baseUser({
          active: false,
          maintenance_role: "property_administrator",
        })
      )
    ).toBe(false);
    expect(
      showsRenewalVisitsSwitch(baseUser({ maintenance_role: "worker" }))
    ).toBe(false);
    expect(
      showsRenewalVisitsSwitch(
        baseUser({ maintenance_role: "assistant_property_manager" })
      )
    ).toBe(false);
  });
});

describe("parseActivityTimestamp", () => {
  it("parses UTC offsets as given", () => {
    const date = parseActivityTimestamp("2026-11-03T19:22:00+00:00");
    expect(date?.toISOString()).toBe("2026-11-03T19:22:00.000Z");
  });

  it("parses a Z suffix", () => {
    const date = parseActivityTimestamp("2026-11-03T19:22:00.000Z");
    expect(date?.toISOString()).toBe("2026-11-03T19:22:00.000Z");
  });

  it("does not guess a zone when the offset is missing", () => {
    expect(parseActivityTimestamp("2026-11-03T19:22:00")).toBeNull();
    expect(parseActivityTimestamp("2026-11-03")).toBeNull();
    expect(parseActivityTimestamp("")).toBeNull();
    expect(parseActivityTimestamp(null)).toBeNull();
  });

  it("formats parsed activity values in the viewer time zone", () => {
    const iso = "2026-11-03T19:22:00+00:00";
    const formatted = formatActivityDateTime(iso, "en");
    const expected = new Date(iso).toLocaleString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    });
    expect(formatted).toBe(expected);
    expect(formatActivityDateTime("2026-11-03T19:22:00", "en")).toBeNull();
  });

  it("formats renewal visit times in America/Toronto labelled ET", () => {
    const formatted = formatVisitDateTime("2026-11-03T19:22:00+00:00", "en");
    expect(formatted).toMatch(/2026/);
    expect(formatted).toMatch(/2:22|14:22/);
    expect(formatted).toMatch(/ET$/);
    expect(formatVisitDateTime("2026-11-03T19:22:00", "en")).toBeNull();
  });
});

describe("deriveTenantAnswer", () => {
  it("returns the latest answer after delivery", () => {
    const answer = deriveTenantAnswer({
      agreed_rent: 1325,
      files: [file({ id: 1 })],
      events: [
        event({
          id: 3,
          from_status: "EN",
          to_status: "RC",
          created_at: "2026-12-22T16:00:00+00:00",
          note: "Tenant accepted the renewal",
        }),
        event({
          id: 2,
          from_status: "LR",
          to_status: "EN",
          created_at: "2026-12-21T16:00:00+00:00",
          note: "Wants to stay",
        }),
        event({
          id: 1,
          from_status: "AD",
          to_status: "LR",
          created_at: "2026-12-20T15:00:00+00:00",
          note: "Notice delivered",
        }),
      ],
    });
    expect(answer).toEqual({
      label: "Accepted",
      status: "RC",
      created_at: "2026-12-22T16:00:00+00:00",
      actor_name: "Pilot User",
      note: "Tenant accepted the renewal",
      agreed_rent: 1325,
    });
  });

  it("maps refused and leaving answers", () => {
    expect(
      deriveTenantAnswer({
        agreed_rent: null,
        files: [file({ id: 1 })],
        events: [
          event({
            id: 2,
            to_status: "EN",
            created_at: "2026-12-21T16:00:00+00:00",
          }),
          event({
            id: 1,
            from_status: "AD",
            to_status: "LR",
            created_at: "2026-12-20T15:00:00+00:00",
          }),
        ],
      })?.label
    ).toBe("Refused, wants to stay");

    expect(
      deriveTenantAnswer({
        agreed_rent: 1400,
        files: [file({ id: 1 })],
        events: [
          event({
            id: 2,
            to_status: "AL",
            created_at: "2026-12-21T16:00:00+00:00",
          }),
          event({
            id: 1,
            from_status: "AD",
            to_status: "LR",
            created_at: "2026-12-20T15:00:00+00:00",
          }),
        ],
      })
    ).toMatchObject({ label: "Leaving", agreed_rent: null });
  });

  it("ignores answers recorded before delivery", () => {
    expect(
      deriveTenantAnswer({
        agreed_rent: 1200,
        files: [file({ id: 1, uploaded_at: "2026-12-20T15:00:00+00:00" })],
        events: [
          event({
            id: 1,
            to_status: "RC",
            created_at: "2026-12-19T15:00:00+00:00",
          }),
        ],
      })
    ).toBeNull();
  });

  it("returns null when delivery has not been recorded", () => {
    expect(
      deriveTenantAnswer({
        agreed_rent: 1200,
        files: [],
        events: [
          event({
            id: 1,
            from_status: "AD",
            to_status: "RC",
          }),
        ],
      })
    ).toBeNull();
  });
});
