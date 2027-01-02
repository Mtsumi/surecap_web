"use client";

import { useMemo, useState } from "react";
import { getAdminToken } from "@/lib/adminAuth";
import { adminUi } from "@/lib/adminUi";
import { formatRenewalMoney } from "@/lib/renewalDisplay";
import {
  acceptedIncreasePercent,
  acceptedIncreaseShare,
  afterVisitStatusLabel,
  LR_DELIVERED_MESSAGE,
} from "@/lib/renewalAfterVisit";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export type AfterVisitRenewal = {
  id: number;
  status: string;
  current_rent: number | null;
  proposed_rent: number | null;
  agreed_rent?: number | null;
  pending_accepted_rent?: number | null;
  pending_accepted_note?: string | null;
  accepted_rent_approval?: string | null;
};

type Outcome = "accepted" | "refused_wants_to_stay" | "leaving";

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string; detail?: string };
    return body.message || body.detail || "Request failed";
  } catch {
    return "Request failed";
  }
}

export function RenewalAfterVisitSection({
  renewal,
  isSuperAdmin,
  locale,
  onChanged,
}: {
  renewal: AfterVisitRenewal;
  isSuperAdmin: boolean;
  locale: "en" | "fr";
  onChanged: () => void;
}) {
  const fr = locale === "fr";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deliveryMessage, setDeliveryMessage] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const [acceptedRent, setAcceptedRent] = useState("");
  const [note, setNote] = useState("");
  const status = (renewal.status || "").toUpperCase();
  const showDelivery = status === "AD" || status === "LR";
  const showAnswer = status === "LR" || status === "EN";
  const pending = renewal.accepted_rent_approval === "pending";
  const declined = renewal.accepted_rent_approval === "declined";
  const typedRent = Number(acceptedRent.replace(",", "."));
  const share = useMemo(
    () =>
      acceptedIncreaseShare(
        renewal.current_rent,
        renewal.proposed_rent,
        Number.isFinite(typedRent) ? typedRent : null
      ),
    [renewal.current_rent, renewal.proposed_rent, typedRent]
  );
  const sharePct = acceptedIncreasePercent(share);
  const under75 = outcome === "accepted" && share != null && share < 0.75;

  async function uploadDelivery(file: File) {
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.append("photo", file);
      const response = await fetch(`${API}/admin/renewals/${renewal.id}/delivery`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getAdminToken()}` },
        body,
      });
      if (!response.ok) throw new Error(await readError(response));
      const result = (await response.json()) as {
        status?: string;
        status_message?: string | null;
        status_message_fr?: string | null;
      };
      if (result.status === "LR") {
        setDeliveryMessage(
          (fr ? result.status_message_fr : result.status_message) ||
            LR_DELIVERED_MESSAGE[locale]
        );
      } else {
        setDeliveryMessage("");
      }
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to upload the acknowledgement");
    } finally {
      setBusy(false);
    }
  }

  async function saveAnswer() {
    if (!outcome) {
      setError(fr ? "Choisissez une réponse." : "Choose an answer.");
      return;
    }
    if ((outcome === "refused_wants_to_stay" || outcome === "leaving") && !proof) {
      setError(
        fr
          ? "Téléversez la réponse écrite du locataire (photo ou PDF)."
          : "Upload the tenant's written answer (photo or PDF)."
      );
      return;
    }
    if (outcome === "accepted" && (!Number.isFinite(typedRent) || typedRent <= 0)) {
      setError(fr ? "Entrez le loyer accepté." : "Enter the rent the tenant accepted.");
      return;
    }
    if (under75 && !note.trim()) {
      setError(
        fr
          ? "Expliquez pourquoi le locataire a accepté moins de 75 % de l'augmentation."
          : "Explain why the tenant accepted less than 75% of the increase."
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.append("outcome", outcome);
      if (outcome === "accepted") body.append("agreed_rent", String(typedRent));
      if (note.trim()) body.append("note", note.trim());
      if (proof) body.append("screenshot", proof);
      const response = await fetch(`${API}/admin/renewals/${renewal.id}/answer`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getAdminToken()}` },
        body,
      });
      if (!response.ok) throw new Error(await readError(response));
      setOutcome(null);
      setProof(null);
      setAcceptedRent("");
      setNote("");
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save the tenant answer");
    } finally {
      setBusy(false);
    }
  }

  async function reviewRent(approve: boolean) {
    setBusy(true);
    setError("");
    try {
      const path = approve ? "approve" : "decline";
      const response = await fetch(
        `${API}/admin/renewals/${renewal.id}/accepted-rent/${path}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${getAdminToken()}` },
        }
      );
      if (!response.ok) throw new Error(await readError(response));
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to review the accepted rent");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 space-y-4">
      <h3 className="font-bold">{fr ? "Après la visite" : "After the visit"}</h3>
      <p className="text-sm text-slate-600">{afterVisitStatusLabel(status, locale)}</p>
      {deliveryMessage ? <p className={adminUi.alertSuccess}>{deliveryMessage}</p> : null}
      {declined ? (
        <p className={adminUi.alertWarn}>
          {fr
            ? "Steve a refusé le loyer accepté. Le statut reste LR : avis remis, en attente de la réponse du locataire."
            : "Steve declined the accepted rent. Status stays LR: notice delivered, waiting for the tenant's answer."}
        </p>
      ) : null}
      {pending ? (
        <div className="rounded border p-3">
          <p className="font-semibold">
            {fr
              ? "Loyer accepté en attente de l'approbation de Steve"
              : "Accepted rent waiting for Steve's approval"}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {fr ? "Loyer proposé" : "Proposed rent"}: {formatRenewalMoney(renewal.proposed_rent)}
            {" · "}
            {fr ? "Loyer accepté" : "Accepted rent"}:{" "}
            {formatRenewalMoney(renewal.pending_accepted_rent ?? null)}
          </p>
          {renewal.pending_accepted_note ? (
            <p className="mt-1 text-sm">{renewal.pending_accepted_note}</p>
          ) : null}
          {isSuperAdmin ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                className={adminUi.btnPrimary}
                disabled={busy}
                onClick={() => void reviewRent(true)}
              >
                {fr ? "Approuver" : "Approve"}
              </button>
              <button
                className={adminUi.btnSecondary}
                disabled={busy}
                onClick={() => void reviewRent(false)}
              >
                {fr ? "Refuser" : "Decline"}
              </button>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              {fr
                ? "Le PDF de confirmation n'est pas envoyé tant que Steve n'a pas approuvé."
                : "The confirmation PDF is not sent until Steve approves."}
            </p>
          )}
        </div>
      ) : null}
      {showDelivery ? (
        <div className="rounded border p-3">
          <p className="font-semibold">
            {fr ? "Accusé de réception TAL signé" : "Signed TAL acknowledgement"}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {fr
              ? "Téléversez la photo de l'accusé signé. Le statut passe à LR quand tous les locataires ont signé."
              : "Upload the photo of the signed acknowledgement. Status moves to LR when every tenant has signed."}
          </p>
          <input
            className="mt-3 block w-full text-sm"
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadDelivery(file);
              e.target.value = "";
            }}
          />
        </div>
      ) : null}
      {showAnswer && !pending ? (
        <div className="rounded border p-3">
          <p className="font-semibold">{fr ? "Réponse du locataire" : "Tenant answer"}</p>
          <p className="mt-1 text-sm text-slate-600">
            {fr
              ? "D'abord l'accusé (LR), ensuite la réponse du locataire."
              : "Acknowledgement first (LR), then the tenant's answer."}
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {(
              [
                ["accepted", fr ? "RC — le locataire a accepté" : "RC — tenant accepted"],
                [
                  "refused_wants_to_stay",
                  fr ? "EN — le locataire refuse mais reste" : "EN — tenant refuses but stays",
                ],
                ["leaving", fr ? "AL — le locataire quitte" : "AL — tenant leaving"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`rounded border px-3 py-2 text-left ${
                  outcome === value ? "border-slate-900 bg-slate-50 font-semibold" : ""
                }`}
                onClick={() => {
                  setOutcome(value);
                  setError("");
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {outcome === "refused_wants_to_stay" || outcome === "leaving" ? (
            <label className="mt-3 block text-sm">
              <span className="mb-1 block font-semibold">
                {outcome === "leaving"
                  ? fr
                    ? "Preuve : avis écrit du locataire (photo ou PDF)"
                    : "Proof: tenant's written notice (photo or PDF)"
                  : fr
                    ? "Preuve : réponse écrite du refus (photo ou PDF)"
                    : "Proof: tenant's written refusal (photo or PDF)"}
              </span>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setProof(e.target.files?.[0] ?? null)}
              />
            </label>
          ) : null}
          {outcome === "accepted" ? (
            <div className="mt-3 space-y-2 text-sm">
              <p>
                {fr ? "Loyer proposé" : "Proposed rent"}:{" "}
                {formatRenewalMoney(renewal.proposed_rent)}
              </p>
              <label className="block">
                <span className="mb-1 block font-semibold">
                  {fr ? "Quel loyer le locataire a-t-il accepté ?" : "What rent did the tenant accept?"}
                </span>
                <input
                  className="w-full rounded border p-2"
                  type="number"
                  min="0"
                  step="0.01"
                  value={acceptedRent}
                  onChange={(e) => setAcceptedRent(e.target.value)}
                />
              </label>
              <p>
                {fr ? "Loyer accepté" : "Accepted amount"}:{" "}
                {Number.isFinite(typedRent) && typedRent > 0
                  ? formatRenewalMoney(typedRent)
                  : "—"}
              </p>
              <p>
                {fr
                  ? "Part de l'augmentation demandée"
                  : "Share of the requested increase"}
                : {sharePct == null ? "—" : `${sharePct}%`}
              </p>
              {under75 ? (
                <p className={adminUi.alertWarn}>
                  {fr
                    ? "Moins de 75 % : le PDF n'est pas envoyé. Une explication est requise pour Steve."
                    : "Under 75%: the PDF is not sent. A short explanation is required for Steve."}
                </p>
              ) : share != null && share >= 0.75 ? (
                <p className="text-slate-600">
                  {fr
                    ? "75 % ou plus : le PDF DocuSeal sera envoyé au locataire."
                    : "75% or more: the DocuSeal PDF will be sent for the tenant to sign."}
                </p>
              ) : null}
            </div>
          ) : null}
          {outcome ? (
            <label className="mt-3 block text-sm">
              <span className="mb-1 block font-semibold">
                {under75
                  ? fr
                    ? "Explication (obligatoire)"
                    : "Explanation (required)"
                  : fr
                    ? "Note (facultatif)"
                    : "Note (optional)"}
              </span>
              <textarea
                className="w-full rounded border p-2"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          ) : null}
          {outcome ? (
            <button
              className={`${adminUi.btnPrimary} mt-3`}
              disabled={busy}
              onClick={() => void saveAnswer()}
            >
              {fr ? "Enregistrer la réponse" : "Save answer"}
            </button>
          ) : null}
        </div>
      ) : null}
      {error ? <p className={adminUi.alertError}>{error}</p> : null}
    </section>
  );
}
