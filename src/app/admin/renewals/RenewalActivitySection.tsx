"use client";

import { useEffect, useRef, useState } from "react";
import { adminUi } from "@/lib/adminUi";
import { formatRenewalMoney } from "@/lib/renewalDisplay";
import {
  downloadRenewalFile,
  getRenewalActivity,
  openRenewalFileInline,
  type RenewalActivity,
} from "@/lib/renewalPilotApi";
import {
  confirmationStatusLabel,
  deriveTenantAnswer,
  formatActivityDateTime,
  formatVisitDateTime,
  visitStatusLabel,
} from "@/lib/renewalPilotHelpers";
import { RenewalFileThumb } from "./RenewalFileThumb";

export function RenewalActivitySection({
  renewalId,
  refreshKey = 0,
}: {
  renewalId: number;
  refreshKey?: number;
}) {
  const [activity, setActivity] = useState<RenewalActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const loadedIdRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Only clear what is shown when switching units; a refresh after a save
    // keeps the current list on screen until the new one arrives.
    const switching = loadedIdRef.current !== renewalId;
    loadedIdRef.current = renewalId;
    setError(null);
    setFileError(null);
    if (switching) {
      setLoading(true);
      setActivity(null);
    }
    getRenewalActivity(renewalId)
      .then((data) => {
        if (!cancelled) setActivity(data);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Unable to load janitor activity");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [renewalId, refreshKey]);

  const visits = activity?.visits ?? [];
  const latestVisit = visits[0] ?? null;
  const olderVisits = visits.slice(1);
  const deliveryFiles = (activity?.files ?? []).filter(
    (file) => file.kind === "letter_delivery_proof"
  );
  const confirmationFiles = (activity?.files ?? []).filter(
    (file) => file.kind === "acceptance_confirmation"
  );
  const answerProofFiles = (activity?.files ?? []).filter(
    (file) => file.kind === "refusal_proof"
  );
  const answer = activity ? deriveTenantAnswer(activity) : null;
  const events = activity?.events ?? [];
  const noRefusal = formatActivityDateTime(
    activity?.no_refusal_confirmed_at,
    "en"
  );

  const openFile = (fileId: number) => {
    openRenewalFileInline(renewalId, fileId).catch((e) =>
      setFileError(e instanceof Error ? e.message : "Unable to open file")
    );
  };

  const downloadFile = (fileId: number, filename: string) => {
    downloadRenewalFile(renewalId, fileId, filename).catch((e) =>
      setFileError(e instanceof Error ? e.message : "Unable to download file")
    );
  };

  return (
    <section className="mt-6">
      <h3 className="font-bold">Janitor activity</h3>
      {loading ? (
        <p className="mt-2 text-sm text-slate-600">Loading janitor activity…</p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {fileError ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {fileError}
        </p>
      ) : null}
      {activity && !loading ? (
        <div className="mt-3 space-y-3">
          <article className={adminUi.cardPad}>
            <h4 className={adminUi.fieldLabel}>Visit</h4>
            {latestVisit ? (
              <div className="mt-2 space-y-1 text-sm">
                <p className="font-semibold">
                  {formatVisitDateTime(latestVisit.starts_at, "en") ?? "—"}
                </p>
                <p>{visitStatusLabel(latestVisit.status)}</p>
                <p className="text-slate-600">
                  Booked by {latestVisit.janitor_name || "—"}
                </p>
                {latestVisit.notes ? (
                  <p className="text-slate-600">{latestVisit.notes}</p>
                ) : null}
                {olderVisits.length ? (
                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {olderVisits.map((visit) => (
                      <li key={visit.id}>
                        {formatVisitDateTime(visit.starts_at, "en") ?? "—"}
                        {" · "}
                        {visitStatusLabel(visit.status)}
                        {visit.janitor_name ? ` · ${visit.janitor_name}` : ""}
                        {visit.notes ? ` · ${visit.notes}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-600">No visit booked</p>
            )}
          </article>

          <article className={adminUi.cardPad}>
            <h4 className={adminUi.fieldLabel}>Letter delivery</h4>
            {deliveryFiles.length ? (
              <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3">
                {deliveryFiles.map((file) => (
                  <li key={file.id}>
                    <RenewalFileThumb
                      renewalId={renewalId}
                      file={file}
                      onError={setFileError}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-600">No delivery photo</p>
            )}
          </article>

          <article className={adminUi.cardPad}>
            <h4 className={adminUi.fieldLabel}>Tenant answer</h4>
            {answer ? (
              <div className="mt-2 space-y-1 text-sm">
                <p className="font-semibold">{answer.label}</p>
                <p className="text-slate-600">
                  {formatActivityDateTime(answer.created_at, "en") ?? "—"}
                  {answer.actor_name ? ` · ${answer.actor_name}` : ""}
                </p>
                {answer.note ? <p>{answer.note}</p> : null}
                {answer.status === "RC" ? (
                  <p>Agreed rent: {formatRenewalMoney(answer.agreed_rent)}</p>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-600">No answer recorded</p>
            )}
            {answerProofFiles.length ? (
              <div className="mt-3">
                <p className="text-xs text-slate-600">Screenshots of the tenant's text or email</p>
                <ul className="mt-2 grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {answerProofFiles.map((file) => (
                    <li key={file.id}>
                      <RenewalFileThumb
                        renewalId={renewalId}
                        file={file}
                        onError={setFileError}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </article>

          <article className={adminUi.cardPad}>
            <h4 className={adminUi.fieldLabel}>Confirmation</h4>
            <p className="mt-2 text-sm font-semibold">
              {confirmationStatusLabel(activity.confirmation_status)}
            </p>
            {confirmationFiles.length ? (
              <ul className="mt-3 space-y-2">
                {confirmationFiles.map((file) => (
                  <li
                    key={file.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-sm"
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{file.original_filename}</span>
                      <span className="block text-xs text-slate-600">
                        {formatActivityDateTime(file.uploaded_at, "en") ?? "—"}
                        {file.uploaded_by_name ? ` · ${file.uploaded_by_name}` : ""}
                      </span>
                    </span>
                    <span className="flex gap-2 text-xs">
                      <button
                        type="button"
                        className={adminUi.link}
                        onClick={() => openFile(file.id)}
                      >
                        View
                      </button>
                      <button
                        type="button"
                        className={adminUi.link}
                        onClick={() =>
                          downloadFile(file.id, file.original_filename)
                        }
                      >
                        Download
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </article>

          <article className={adminUi.cardPad}>
            <h4 className={adminUi.fieldLabel}>No refusal confirmed</h4>
            <p className="mt-2 text-sm font-semibold">
              {noRefusal ?? "Not confirmed"}
            </p>
          </article>

          <article className={adminUi.cardPad}>
            <h4 className={adminUi.fieldLabel}>History</h4>
            {events.length ? (
              <ul className="mt-2 space-y-2 text-sm">
                {events.map((event) => {
                  const isAction =
                    Boolean(event.from_status) &&
                    event.from_status === event.to_status;
                  return (
                    <li key={event.id}>
                      <p className="font-semibold">
                        {isAction
                          ? event.note || "Update"
                          : (event.from_status || "—") +
                            " to " +
                            (event.to_status || "—")}
                      </p>
                      <p className="text-xs text-slate-600">
                        {formatActivityDateTime(event.created_at, "en") ?? "—"}
                        {event.actor_name ? ` · ${event.actor_name}` : ""}
                      </p>
                      {event.note && !isAction ? (
                        <p className="text-slate-600">{event.note}</p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-600">No history yet</p>
            )}
          </article>
        </div>
      ) : null}
    </section>
  );
}
