import { describe, expect, it } from "vitest";
import {
  compareUnitNumbers,
  filterRenewals,
  sortRenewals,
  visibleRenewals,
  type RenewalListRow,
} from "./renewalList";

function row(
  partial: Partial<RenewalListRow> & Pick<RenewalListRow, "id" | "unit_number">
): RenewalListRow {
  return {
    building_id: 11,
    building_name: "Goyer",
    status: "EN",
    lease_end: "2027-06-30",
    distribution_date: "2027-01-01",
    days_left: 100,
    people: [{ name: "Alex Tenant", role: "tenant" }],
    ...partial,
  };
}

describe("compareUnitNumbers", () => {
  it("orders numeric units and keeps letter suffixes after the base unit", () => {
    const units = ["200", "100A", "092", "100", "096"];
    expect([...units].sort(compareUnitNumbers)).toEqual([
      "092",
      "096",
      "100",
      "100A",
      "200",
    ]);
  });
});

describe("filterRenewals", () => {
  const rows = [
    row({ id: 1, unit_number: "100", people: [{ name: "Alex Tenant", role: "tenant" }] }),
    row({
      id: 2,
      building_id: 12,
      building_name: "Linton",
      unit_number: "102",
      status: "AD",
      distribution_date: "2027-03-01",
      people: [{ name: "Blair Tenant", role: "tenant" }],
    }),
  ];

  it("matches building, unit, and tenant search text", () => {
    expect(filterRenewals(rows, { query: "linton 102" }).map((item) => item.id)).toEqual([2]);
    expect(filterRenewals(rows, { query: "alex" }).map((item) => item.id)).toEqual([1]);
  });

  it("filters by building and status together", () => {
    expect(
      filterRenewals(rows, { buildingId: "12", status: "AD" }).map((item) => item.id)
    ).toEqual([2]);
  });

  it("filters by distribution date range", () => {
    expect(
      filterRenewals(rows, {
        distributionFrom: "2027-02-01",
        distributionTo: "2027-03-31",
      }).map((item) => item.id)
    ).toEqual([2]);
  });
});

describe("sortRenewals", () => {
  it("defaults to building then unit order", () => {
    const rows = [
      row({ id: 1, building_id: 12, building_name: "Linton", unit_number: "092" }),
      row({ id: 2, unit_number: "200" }),
      row({ id: 3, unit_number: "100A" }),
      row({ id: 4, unit_number: "100" }),
    ];
    expect(sortRenewals(rows, "unit").map((item) => item.id)).toEqual([4, 3, 2, 1]);
  });

  it("puts missing distribution dates and sheet day labels last", () => {
    const rows = [
      row({
        id: 1,
        unit_number: "100",
        distribution_date: null,
        days_left: "NA",
      }),
      row({
        id: 2,
        unit_number: "200",
        distribution_date: "2027-01-31",
        days_left: 20,
      }),
    ];
    expect(sortRenewals(rows, "distribution_date").map((item) => item.id)).toEqual([2, 1]);
    expect(sortRenewals(rows, "days_left").map((item) => item.id)).toEqual([2, 1]);
  });
});

describe("visibleRenewals", () => {
  it("filters first, then sorts by building and unit", () => {
    const rows = [
      row({ id: 1, unit_number: "200" }),
      row({ id: 2, building_id: 12, building_name: "Linton", unit_number: "092" }),
      row({ id: 3, unit_number: "100" }),
    ];
    expect(visibleRenewals(rows, { buildingId: "11" }).map((item) => item.id)).toEqual([
      3, 1,
    ]);
  });
});
