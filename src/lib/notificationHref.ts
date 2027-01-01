import type { AdminNotification } from "./adminApi";

export function notificationHref(
  item: Pick<AdminNotification, "entity_type" | "entity_id"> &
    Partial<Pick<AdminNotification, "kind">>
): string {
  if (item.kind === "renewal_leaving_followup") {
    return "/admin/dashboard#tasks-section";
  }
  if (item.kind === "renewal_leaving_may_stay") {
    return `/admin/renewals?renewal=${item.entity_id}`;
  }
  if (item.entity_type === "maintenance_ticket") {
    return `/admin/maintenance/${item.entity_id}`;
  }
  if (item.entity_type === "unit_media") {
    return "/admin/unit-media";
  }
  if (item.entity_type === "janitor_availability") {
    return "/admin/scheduling/availability";
  }
  return "/admin/notifications";
}
