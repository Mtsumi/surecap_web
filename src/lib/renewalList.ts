/** Client-side filter and sort helpers for the admin renewals table. */

export type RenewalListPerson = {
  name: string;
  role: string;
};

export type RenewalListRow = {
  id: number;
  building_id: number;
  building_name: string;
  unit_number: string;
  status: string;
  lease_end: string | null;
  days_left: number | null;
  people: RenewalListPerson[];
};

export type RenewalSort = "unit" | "lease_end" | "days_left" | "status";

const STATUS_ORDER: Record<string, number> = {
  AV: 0,
  AD: 1,
  EN: 2,
  LR: 3,
  RC: 4,
  RN: 5,
  FIX: 6,
  TAL: 7,
  R: 8,
  AL: 9,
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

function compareNullableNumber(
  a: number | null,
  b: number | null,
  missingLast = true
): number {
  if (a == null && b == null) return 0;
  if (a == null) return missingLast ? 1 : -1;
  if (b == null) return missingLast ? -1 : 1;
  return a - b;
}

function compareNullableDate(a: string | null, b: string | null): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a.localeCompare(b);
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
  opts: { buildingId?: string; status?: string; query?: string }
): T[] {
  return rows.filter((row) => {
    if (opts.buildingId && String(row.building_id) !== opts.buildingId) return false;
    if (opts.status && row.status !== opts.status) return false;
    return matchesRenewalSearch(row, opts.query ?? "");
  });
}

export function sortRenewals<T extends RenewalListRow>(rows: T[], sort: RenewalSort): T[] {
  const copy = [...rows];
  copy.sort((a, b) => {
    if (sort === "lease_end") {
      const dates = compareNullableDate(a.lease_end, b.lease_end);
      return dates !== 0 ? dates : compareRenewalUnits(a, b);
    }
    if (sort === "days_left") {
      const days = compareNullableNumber(a.days_left, b.days_left);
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
