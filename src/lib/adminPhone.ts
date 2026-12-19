/** Display Canadian admin phones with +1; leave other values unchanged. */
export function formatAdminPhone(phone: string | null | undefined): string {
  if (phone == null) return "";
  const trimmed = phone.trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/\D/g, "");
  const local = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (local.length === 10) {
    return `+1 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
  }
  return trimmed;
}

export function adminPhoneHref(phone: string): string {
  const formatted = formatAdminPhone(phone);
  const digits = formatted.replace(/[^\d+]/g, "");
  return `tel:${digits || phone.replace(/[^\d+]/g, "")}`;
}
