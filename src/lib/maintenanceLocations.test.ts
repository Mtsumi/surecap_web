import { describe, expect, it } from "vitest";
import {
  OTHER_LOCATION,
  locationDraftFields,
  locationOptionValue,
  parseLocationOption,
  unitOptionValue,
} from "./maintenanceLocations";

const saved = [{ id: 7, label: "Boiler room" }];

describe("locationDraftFields", () => {
  it("sends a unit without a label", () => {
    expect(locationDraftFields(unitOptionValue(3), "ignored", saved)).toEqual({
      unit_id: 3,
      location_kind: "unit",
    });
  });

  it("sends a saved location without asking for approval", () => {
    expect(locationDraftFields(locationOptionValue(7), "", saved)).toEqual({
      unit_id: null,
      location_kind: "common_area",
      location_label: "Boiler room",
    });
  });

  it("flags typed text as other", () => {
    expect(locationDraftFields(OTHER_LOCATION, "  Roof ", saved)).toEqual({
      unit_id: null,
      location_kind: "common_area",
      location_label: "Roof",
      location_other: true,
    });
  });

  it("is not ready until the choice is complete", () => {
    expect(locationDraftFields("", "", saved)).toBeNull();
    expect(locationDraftFields(OTHER_LOCATION, "   ", saved)).toBeNull();
    expect(locationDraftFields(locationOptionValue(99), "", saved)).toBeNull();
  });
});

it("parses only unit and location options", () => {
  expect(parseLocationOption("unit:4")).toEqual({ type: "unit", id: 4 });
  expect(parseLocationOption("other")).toBeNull();
});
