import type { MaintenanceLocation, MaintenanceTicketDraftInput } from "./adminApi";

export const OTHER_LOCATION = "other";

export const unitOptionValue = (id: number) => `unit:${id}`;
export const locationOptionValue = (id: number) => `location:${id}`;

/** Read an option value back; null for "", "other" or anything unexpected. */
export function parseLocationOption(
  value: string
): { type: "unit" | "location"; id: number } | null {
  const match = /^(unit|location):(\d+)$/.exec(value);
  return match ? { type: match[1] as "unit" | "location", id: Number(match[2]) } : null;
}

/** API location fields for the dropdown choice, or null until it is complete. */
export function locationDraftFields(
  choice: string,
  otherText: string,
  locations: MaintenanceLocation[]
): Omit<MaintenanceTicketDraftInput, "building_id"> | null {
  if (choice === OTHER_LOCATION) {
    const label = otherText.trim();
    return label
      ? { unit_id: null, location_kind: "common_area", location_label: label, location_other: true }
      : null;
  }
  const picked = parseLocationOption(choice);
  if (!picked) return null;
  if (picked.type === "unit") return { unit_id: picked.id, location_kind: "unit" };
  const saved = locations.find((l) => l.id === picked.id);
  return saved
    ? { unit_id: null, location_kind: "common_area", location_label: saved.label }
    : null;
}
