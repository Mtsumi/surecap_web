/** Display helpers for DocuSeal renewal confirmation on the admin drawer. */

import {
  confirmationStatusLabel,
  formatActivityDateTime,
  parseActivityTimestamp,
} from "./renewalPilotHelpers";

export type RenewalConfirmationPerson = {
  id: number;
  name: string;
  role: string;
  email: string | null;
  phone: string | null;
};

export type RenewalConfirmationFile = {
  id: number;
  original_filename: string;
  content_type: string | null;
  byte_size: number;
  uploaded_at: string | null;
};

export type RenewalDocusealSigner = {
  person_id: number;
  name: string;
  email: string | null;
  status: string;
  signed_at: string | null;
  last_reminded_at: string | null;
};

export type RenewalDocusealState = {
  signed_via?: "upload" | "docuseal" | null;
  uploaded_file_id?: number | null;
  available: boolean;
  submission_id: number | null;
  status: string | null;
  signed_count: number;
  signer_count: number;
  signers: RenewalDocusealSigner[];
  missing_emails: string[];
  template_available: boolean;
  sent_at: string | null;
  completed_at: string | null;
};

export type RenewalConfirmationPrep = {
  renewal_id: number;
  signed_via?: "upload" | "docuseal" | null;
  confirmation_status: string | null;
  template_path: string | null;
  signers: RenewalConfirmationPerson[];
  signer_count: number;
  files: RenewalConfirmationFile[];
  docuseal: RenewalDocusealState | null;
};

export type ConfirmationTenantRow = {
  key: string;
  name: string;
  email: string | null;
  status: string;
  signed_at: string | null;
};

export function isRenewalTenant(person: { role?: string | null }): boolean {
  return (person.role ?? "tenant") === "tenant";
}

export function confirmationSignedByUpload(prep: RenewalConfirmationPrep): boolean {
  return prep.docuseal?.signed_via === "upload" || prep.signed_via === "upload";
}

export function confirmationHasPreviousUploadSend(prep: RenewalConfirmationPrep): boolean {
  const submission = (prep.docuseal?.status ?? "").trim().toLowerCase();
  return (
    confirmationSignedByUpload(prep) &&
    (submission === "sent" || submission === "pending")
  );
}

export function confirmationTenants(
  prep: RenewalConfirmationPrep
): ConfirmationTenantRow[] {
  if (confirmationSignedByUpload(prep)) {
    const people = (prep.signers ?? []).filter(isRenewalTenant);
    if (people.length) {
      return people.map((person) => ({
        key: `person-${person.id}`,
        name: person.name?.trim() || "—",
        email: person.email,
        status: "signed",
        signed_at: null,
      }));
    }
    return (prep.docuseal?.signers ?? []).map((signer) => ({
      key: `person-${signer.person_id}`,
      name: signer.name?.trim() || "—",
      email: signer.email,
      status: "signed",
      signed_at: null,
    }));
  }
  const remote = prep.docuseal?.signers ?? [];
  const submission = (prep.docuseal?.status ?? "").trim().toLowerCase();
  if (remote.length && submission !== "cancelled") {
    return remote.map((signer) => ({
      key: `person-${signer.person_id}`,
      name: signer.name?.trim() || "—",
      email: signer.email,
      status: signer.status,
      signed_at: signer.signed_at,
    }));
  }
  return (prep.signers ?? [])
    .filter(isRenewalTenant)
    .map((person) => ({
      key: `person-${person.id}`,
      name: person.name?.trim() || "—",
      email: person.email,
      status: "sent",
      signed_at: null,
    }));
}

export function confirmationSignedProgress(prep: RenewalConfirmationPrep): {
  signed: number;
  total: number;
} {
  if (confirmationSignedByUpload(prep)) {
    const total = confirmationTenants(prep).length;
    return { signed: total, total };
  }
  const tenants = confirmationTenants(prep);
  const submission = (prep.docuseal?.status ?? "").trim().toLowerCase();
  const total = prep.docuseal?.signer_count ?? tenants.length;
  const signed =
    submission === "cancelled"
      ? 0
      : (prep.docuseal?.signed_count ??
        tenants.filter((row) => row.status === "signed").length);
  return { signed, total };
}

export function confirmationSignerChipLabel(
  status: string | null | undefined,
  signedAt: string | null | undefined,
  locale: "fr" | "en" = "en"
): string {
  const key = (status ?? "").trim().toLowerCase();
  if (key === "opened") return locale === "fr" ? "Ouvert" : "Opened";
  if (key === "declined") return locale === "fr" ? "Refusé" : "Declined";
  if (key === "signed") {
    const when = formatActivityDateTime(signedAt, locale);
    const signed = locale === "fr" ? "Signé" : "Signed";
    return when ? `${signed} · ${when}` : signed;
  }
  return locale === "fr" ? "Non signé" : "Not signed";
}

export function confirmationPlainStatus(
  status: string | null | undefined
): string {
  return confirmationStatusLabel(status);
}

export function confirmationMissingEmails(
  prep: RenewalConfirmationPrep
): string[] {
  if (prep.docuseal?.missing_emails?.length) {
    return prep.docuseal.missing_emails.filter((name) => name.trim());
  }
  return confirmationTenants(prep)
    .filter((row) => !(row.email ?? "").trim())
    .map((row) => row.name);
}

export function confirmationSendBlocked(prep: RenewalConfirmationPrep): boolean {
  if (confirmationMissingEmails(prep).length) return true;
  if (prep.docuseal && prep.docuseal.template_available === false) return true;
  return false;
}

export function confirmationIsSent(prep: RenewalConfirmationPrep): boolean {
  const confirmation = (prep.confirmation_status ?? "").trim().toLowerCase();
  if (confirmation === "signed") return false;
  const submission = (prep.docuseal?.status ?? "").trim().toLowerCase();
  return confirmation === "sent" || submission === "sent";
}

export function confirmationCanSend(prep: RenewalConfirmationPrep): boolean {
  if (confirmationIsSent(prep)) return false;
  const confirmation = (prep.confirmation_status ?? "").trim().toLowerCase();
  if (confirmation === "signed") return false;
  return confirmation === "pending" || confirmation === "not_needed" || !confirmation;
}

export function confirmationCanRemind(prep: RenewalConfirmationPrep): boolean {
  if (!confirmationIsSent(prep)) return false;
  const { signed, total } = confirmationSignedProgress(prep);
  return total > 0 && signed < total;
}

export function confirmationCanCancel(prep: RenewalConfirmationPrep): boolean {
  return confirmationIsSent(prep);
}

export function confirmationLastSendCancelled(prep: RenewalConfirmationPrep): boolean {
  const confirmation = (prep.confirmation_status ?? "").trim().toLowerCase();
  const submission = (prep.docuseal?.status ?? "").trim().toLowerCase();
  return submission === "cancelled" && confirmation !== "signed" && confirmation !== "sent";
}

export function confirmationAwaitingSignatures(prep: RenewalConfirmationPrep | null): boolean {
  if (!prep) return false;
  const confirmation = (prep.confirmation_status ?? "").trim().toLowerCase();
  if (confirmation === "signed") return false;
  const submission = (prep.docuseal?.status ?? "").trim().toLowerCase();
  if (submission) return submission === "sent";
  return confirmation === "sent";
}

export function splitConfirmationFiles(prep: RenewalConfirmationPrep): {
  current: RenewalConfirmationFile | null;
  previous: RenewalConfirmationFile[];
} {
  const files = [...(prep.files ?? [])].sort((a, b) => b.id - a.id);
  const uploadedId = confirmationSignedByUpload(prep)
    ? prep.docuseal?.uploaded_file_id
    : null;
  const current = files.find((file) => file.id === uploadedId) ?? files[0] ?? null;
  return {
    current,
    previous: files.filter((file) => file.id !== current?.id),
  };
}

export function confirmationFileLabel(
  file: RenewalConfirmationFile,
  locale: "fr" | "en"
): string {
  const date = parseActivityTimestamp(file.uploaded_at);
  if (!date) {
    return (
      file.original_filename?.trim() ||
      (locale === "fr" ? "Confirmation signée" : "Signed confirmation")
    );
  }
  const formatted = date.toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  return (locale === "fr" ? "Copie signée" : "Signed copy") + " · " + formatted;
}
