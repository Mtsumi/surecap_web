/** Admin helpers for TAL screening dossier PDFs. */

export type TalDossierDocRef = {
  id: number;
  document_type?: string | null;
};

export type TalDossierLike = {
  dossier?: string;
  pdf_document_id?: number | null;
};

/** Prefer job-message pdf_document_id; else member_documents tal_dossier_* . */
export function resolveTalDossierDocument(
  dossier: TalDossierLike | null | undefined,
  memberDocs: TalDossierDocRef[] | null | undefined
): { id: number; contentType: string } | null {
  const fromJob = dossier?.pdf_document_id;
  if (typeof fromJob === "number" && Number.isFinite(fromJob)) {
    return { id: fromJob, contentType: "application/pdf" };
  }
  const number = (dossier?.dossier || "").trim();
  if (!number || !memberDocs?.length) return null;
  const prefix = `tal_dossier_${number}`;
  const match = [...memberDocs]
    .reverse()
    .find(
      (d) =>
        typeof d.document_type === "string" &&
        (d.document_type === prefix ||
          d.document_type.startsWith(`${prefix}_`) ||
          d.document_type.replace(/[^A-Za-z0-9._-]+/g, "_") ===
            prefix.replace(/[^A-Za-z0-9._-]+/g, "_"))
    );
  if (match) return { id: match.id, contentType: "application/pdf" };
  return null;
}
