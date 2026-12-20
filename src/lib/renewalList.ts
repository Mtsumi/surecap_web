/** Client-side filter and sort helpers for the admin renewals table. */

export type RenewalListPerson = {
  name: string;
  role: string;
};

export type RenewalDaysLeft = number | string | null;

export type RenewalListRow = {
  id: number;
  building_id: number;
  building_name: string;
  unit_number: string;
  status: string;
  lease_end: string | null;
  distribution_date: string | null;
  days_left: RenewalDaysLeft;
  people: RenewalListPerson[];
};

export type RenewalSort = "unit" | "distribution_date" | "days_left" | "status";

const STATUS_ORDER: Record<string, number> = {
  AV: 0,
  AD: 1,
  EN: 2,
  LR: 3,
  RC: 4,
  RN: 5,
  FIX: 6,
  TAL: 7,
  DD: 8,
  R: 9,
  AL: 10,
};

export function tenantLabel(row: RenewalListRow): string {
  return (row.people ?? [])
    .filter((person) => person.role === "tenant")
    .map((person) => person.name)
    .join(" & ");
}

export function compareUnitNumbers(a: string, b: string): number {
  const parse = (value: string) => {
    const trimmed = value.trim();
    const match = trimmed.match(/^(\d+)(.*)$/);
    if (!match) {
      return { n: Number.POSITIVE_INFINITY, rest: trimmed.toLowerCase() };
    }
    return { n: Number(match[1]), rest: match[2].toLowerCase() };
  };
  const left = parse(a);
  const right = parse(b);
  if (left.n !== right.n) return left.n - right.n;
  return left.rest.localeCompare(right.rest);
}

export function compareRenewalUnits(a: RenewalListRow, b: RenewalListRow): number {
  const building = a.building_name.localeCompare(b.building_name);
  if (building !== 0) return building;
  return compareUnitNumbers(a.unit_number, b.unit_number);
}

function compareNullableDate(a: string | null, b: string | null): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a.localeCompare(b);
}

function daysLeftRank(value: RenewalDaysLeft): number {
  if (typeof value === "number") return 0;
  if (value == null || value === "") return 2;
  return 1;
}

export function compareDaysLeft(a: RenewalDaysLeft, b: RenewalDaysLeft): number {
  const leftRank = daysLeftRank(a);
  const rightRank = daysLeftRank(b);
  if (leftRank !== rightRank) return leftRank - rightRank;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a ?? "").localeCompare(String(b ?? ""));
}

export function matchesRenewalSearch(row: RenewalListRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    row.building_name,
    row.unit_number,
    `${row.building_name} ${row.unit_number}`,
    `${row.building_name} / ${row.unit_number}`,
    tenantLabel(row),
    row.status,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

export function filterRenewals<T extends RenewalListRow>(
  rows: T[],
  opts: {
    buildingId?: string;
    status?: string;
    query?: string;
    distributionFrom?: string;
    distributionTo?: string;
  }
): T[] {
  return rows.filter((row) => {
    if (opts.buildingId && String(row.building_id) !== opts.buildingId) return false;
    if (opts.status && row.status !== opts.status) return false;
    if (opts.distributionFrom || opts.distributionTo) {
      if (!row.distribution_date) return false;
      if (opts.distributionFrom && row.distribution_date < opts.distributionFrom) {
        return false;
      }
      if (opts.distributionTo && row.distribution_date > opts.distributionTo) {
        return false;
      }
    }
    return matchesRenewalSearch(row, opts.query ?? "");
  });
}

export function sortRenewals<T extends RenewalListRow>(rows: T[], sort: RenewalSort): T[] {
  const copy = [...rows];
  copy.sort((a, b) => {
    if (sort === "distribution_date") {
      const dates = compareNullableDate(a.distribution_date, b.distribution_date);
      return dates !== 0 ? dates : compareRenewalUnits(a, b);
    }
    if (sort === "days_left") {
      const days = compareDaysLeft(a.days_left, b.days_left);
      return days !== 0 ? days : compareRenewalUnits(a, b);
    }
    if (sort === "status") {
      const left = STATUS_ORDER[a.status] ?? 3;
      const right = STATUS_ORDER[b.status] ?? 3;
      if (left !== right) return left - right;
      return compareRenewalUnits(a, b);
    }
    return compareRenewalUnits(a, b);
  });
  return copy;
}

export function visibleRenewals<T extends RenewalListRow>(
  rows: T[],
  opts: {
    buildingId?: string;
    status?: string;
    query?: string;
    distributionFrom?: string;
    distributionTo?: string;
    sort?: RenewalSort;
  }
): T[] {
  return sortRenewals(filterRenewals(rows, opts), opts.sort ?? "unit");
}

export function uniqueRenewalStatuses(rows: RenewalListRow[]): string[] {
  return Array.from(new Set(rows.map((row) => row.status).filter(Boolean))).sort(
    (a, b) => (STATUS_ORDER[a] ?? 3) - (STATUS_ORDER[b] ?? 3) || a.localeCompare(b)
  );
}
