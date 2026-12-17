/** ID document upload slots (personal step + invite flow). */

export type IdDocumentKind =
  | "driver_licence"
  | "medicare"
  | "passport"
  | "pr_card"
  | "refugee_claimant"
  | "other";

export const ID_DOCUMENT_SLOTS: Record<IdDocumentKind, readonly string[]> = {
  driver_licence: ["id_driver_licence_front", "id_driver_licence_back"],
  medicare: ["id_medicare"],
  passport: ["id_passport"],
  pr_card: ["id_pr_card_front"],
  refugee_claimant: ["id_refugee_claimant"],
  other: ["id_other"],
};

/**
 * File-browser accept list. Images first; PDF via extension only.
 * Do not include `application/pdf` — Android/iOS then open a documents
 * picker and hide photos from the filesystem.
 */
export const ACCEPTED_UPLOAD_TYPES =
  "image/*,image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif,.pdf";

/** ID / medicare / licence: camera or image only (for the "Take photo" button). */
export const ACCEPTED_ID_UPLOAD_TYPES =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";

/** ID documents via file browser — images and PDF scans. */
export const ACCEPTED_ID_UPLOAD_TYPES_WITH_PDF = ACCEPTED_UPLOAD_TYPES;

const ID_TYPES = new Set(
  Object.values(ID_DOCUMENT_SLOTS).flatMap((slots) => [...slots])
);

export function idSlotsForKind(kind: IdDocumentKind): readonly string[] {
  return ID_DOCUMENT_SLOTS[kind];
}

export function idUploadComplete(
  kind: IdDocumentKind,
  uploadedTypes: Iterable<string>
): boolean {
  const uploaded = new Set(uploadedTypes);
  return idSlotsForKind(kind).every((slot) => uploaded.has(slot));
}

/** Prefer a complete ID kind; otherwise the kind with the most matching slots. */
export function inferIdKindFromDocumentTypes(
  documentTypes: Iterable<string>,
  fallback: IdDocumentKind = "passport"
): IdDocumentKind {
  const uploaded = new Set(
    Array.from(documentTypes).filter((type) => ID_TYPES.has(type))
  );
  if (uploaded.size === 0) return fallback;

  const kinds = Object.keys(ID_DOCUMENT_SLOTS) as IdDocumentKind[];
  const complete = kinds.filter((kind) => idUploadComplete(kind, uploaded));
  if (complete.includes("driver_licence")) return "driver_licence";
  if (complete.length === 1) return complete[0];
  if (complete.length > 1) return complete[0];

  let best: IdDocumentKind = fallback;
  let bestScore = 0;
  for (const kind of kinds) {
    const score = idSlotsForKind(kind).filter((slot) => uploaded.has(slot)).length;
    if (score > bestScore) {
      bestScore = score;
      best = kind;
    }
  }
  return bestScore > 0 ? best : fallback;
}

export function staleIdDocumentTypes(
  kind: IdDocumentKind,
  documentTypes: Iterable<string>
): string[] {
  const active = new Set(idSlotsForKind(kind));
  return Array.from(documentTypes).filter(
    (type) => type.startsWith("id_") && ID_TYPES.has(type) && !active.has(type)
  );
}
