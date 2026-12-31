"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  MaintenanceTicket,
  MaintenanceWorker,
  adminMe,
  approveMaintenanceClose,
  assignMaintenanceWorker,
  completeMaintenanceJob,
  getBrowserPunchGps,
  getMaintenanceTicket,
  getMaintenanceTicketTenantContact,
  listMaintenanceWorkers,
  postMaintenanceOwnerDecision,
  proposeMaintenanceVisit,
  startMaintenanceJob,
  uploadMaintenanceTicketAttachment,
  UnitTenantContact,
} from "@/lib/adminApi";
import { useAdminLocaleContext } from "../../AdminLocaleContext";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import {
  maintenanceCategoryLabel,
  maintenanceStatusClass,
  maintenanceStatusLabel,
  maintenanceWorkerPickerLabel,
  maintenanceWorkerDisplayName,
  hasAnyRole,
  tenantNotHomeEntryAllowed,
} from "@/lib/maintenanceAdmin";
import MaintenanceAttachmentThumb from "../MaintenanceAttachmentThumb";
import MaintenancePhotoInputs from "../MaintenancePhotoInputs";

function ticketLocation(ticket: MaintenanceTicket): string {
  if (ticket.location_kind === "unit") {
    return ticket.unit_number ? `#${ticket.unit_number}` : "—";
  }
  return ticket.location_label || "—";
}

export default function MaintenanceDetailPage() {
  const params = useParams();
  const ticketId = Number(params.id);
  const { t, locale } = useAdminLocaleContext();
  const [ticket, setTicket] = useState<MaintenanceTicket | null>(null);
  const [viewerId, setViewerId] = useState<number | null>(null);
  const [isSuper, setIsSuper] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [workers, setWorkers] = useState<MaintenanceWorker[]>([]);
  const [workerId, setWorkerId] = useState<number | "">("");
  const [mmBusy, setMmBusy] = useState(false);
  const [workerBusy, setWorkerBusy] = useState(false);
  const [canAssign, setCanAssign] = useState(false);
  const [canClose, setCanClose] = useState(false);
  const [canViewContact, setCanViewContact] = useState(false);
  const [tenantContact, setTenantContact] = useState<UnitTenantContact | null>(null);
  const [contactMissing, setContactMissing] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [visitVacant, setVisitVacant] = useState(false);
  const [visitEmail, setVisitEmail] = useState("");
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [visitStart, setVisitStart] = useState(() => {
    const d = new Date();
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 2);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [visitEnd, setVisitEnd] = useState(() => {
    const d = new Date();
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 4);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });

  const reportError = useCallback((msg: string) => setError(msg), []);

  useEffect(() => {
    if (!Number.isFinite(ticketId)) {
      setError(t("maintenanceError"));
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([getMaintenanceTicket(ticketId), adminMe()])
      .then(([data, user]) => {
        if (cancelled) return;
        setTicket(data);
        setViewerId(user.id);
        setIsSuper(user.is_super_admin);
        const isMm = hasAnyRole(user, ["maintenance_manager"]);
        const assign = user.is_super_admin || isMm;
        const close = user.is_super_admin || isMm;
        const viewContact =
          Boolean(data.unit_id) &&
          (user.is_super_admin ||
            hasAnyRole(user, [
              "maintenance_manager",
              "assistant_property_manager",
              "property_administrator",
            ]) ||
            data.assigned_worker_id === user.id);
        setCanAssign(assign);
        setCanClose(close);
        setCanViewContact(viewContact);
        if (assign) {
          listMaintenanceWorkers()
            .then(setWorkers)
            .catch(() => setWorkers([]));
        }
        if (viewContact) {
          getMaintenanceTicketTenantContact(ticketId)
            .then((c) => {
              setTenantContact(c);
              setContactMissing(false);
              setContactError(null);
            })
            .catch((e) => {
              setTenantContact(null);
              const msg = e instanceof Error ? e.message : "";
              const missing =
                /no tenant contact/i.test(msg) || /has no unit/i.test(msg);
              setContactMissing(missing);
              setContactError(
                missing ? null : t("maintenanceTenantContactLoadError")
              );
            });
        } else {
          setTenantContact(null);
          setContactMissing(false);
          setContactError(null);
        }
      })
      .catch((e) => {
        if (cancelled) return;
        setError(formatAdminFetchError(e, locale, t("maintenanceError")));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ticketId, locale, t]);

  const onDecision = async (decision: "approve" | "decline" | "hold") => {
    if (decisionBusy) return;
    const reasonText = reason.trim();
    if ((decision === "decline" || decision === "hold") && !reasonText) {
      setError(t("maintenanceReasonRequired"));
      return;
    }
    setDecisionBusy(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await postMaintenanceOwnerDecision(ticketId, {
        decision,
        reason: reasonText || null,
      });
      setTicket(updated);
      setMessage(t("maintenanceDecisionSaved"));
    } catch (e) {
      setError(formatAdminFetchError(e, locale, t("maintenanceError")));
    } finally {
      setDecisionBusy(false);
    }
  };

  const onAssign = async () => {
    if (mmBusy || workerId === "") return;
    setMmBusy(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await assignMaintenanceWorker(ticketId, Number(workerId));
      setTicket(updated);
      setMessage(t("maintenanceDecisionSaved"));
    } catch (e) {
      setError(formatAdminFetchError(e, locale, t("maintenanceError")));
    } finally {
      setMmBusy(false);
    }
  };

  const onPhoto = async (files: File[], kind: "issue" | "completion" = "issue") => {
    if (!files.length || uploadBusy) return;
    setUploadBusy(true);
    setError(null);
    try {
      for (const file of files) {
        const updated = await uploadMaintenanceTicketAttachment(ticketId, file, kind);
        setTicket(updated);
      }
    } catch (e) {
      setError(formatAdminFetchError(e, locale, t("maintenanceError")));
    } finally {
      setUploadBusy(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-[var(--ml-steel)]">{t("loading")}</p>;
  }

  if (!ticket) {
    return (
      <>
        <Link href="/admin/maintenance" className={adminUi.link}>
          {t("maintenanceBack")}
        </Link>
        {error ? <p className={`${adminUi.alertError} mt-4`}>{error}</p> : null}
      </>
    );
  }

  const showOwnerPanel = isSuper && ticket.status === "pending_owner";
  const isAssignee = viewerId != null && ticket.assigned_worker_id === viewerId;
  const issuePhotos = ticket.attachments.filter((a) => a.kind === "issue");
  const completionPhotos = ticket.attachments.filter((a) => a.kind === "completion");

  const renderPhotoGrid = (items: typeof issuePhotos) =>
    items.length > 0 ? (
      <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((a) => (
          <li key={a.id}>
            <MaintenanceAttachmentThumb
              ticketId={ticket.id}
              attachment={a}
              disabled={uploadBusy}
              locale={locale}
              t={t}
              onError={reportError}
            />
          </li>
        ))}
      </ul>
    ) : (
      <p className="mt-2 text-sm text-[var(--ml-steel)]">—</p>
    );

  return (
    <>
      <p className="mb-2">
        <Link href="/admin/maintenance" className={adminUi.link}>
          {t("maintenanceBack")}
        </Link>
      </p>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className={adminUi.pageTitle}>
          {t("maintenanceDetailTitle").replace("{id}", String(ticket.id))}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {tenantNotHomeEntryAllowed(ticket.tenant_reply) ? (
            <span className="rounded-full border border-[#e7e0d6] bg-[#f6f3ee] px-2 py-0.5 text-xs font-semibold text-[#8b4513]">
              {t("maintenanceTenantNotHomeEntry")}
            </span>
          ) : null}
          <span className={maintenanceStatusClass(ticket.status)}>
            {maintenanceStatusLabel(ticket.status, locale)}
          </span>
        </div>
      </div>

      {error ? <p className={`${adminUi.alertError} mt-4`}>{error}</p> : null}
      {message ? <p className={`${adminUi.alertSuccess} mt-4`}>{message}</p> : null}

      <div className={`${adminUi.card} ${adminUi.cardPad} mt-6 space-y-3`}>
        <p className="text-sm text-[var(--ml-steel)]">
          {ticket.building_name ?? ticket.building_id} · {ticketLocation(ticket)} ·{" "}
          {maintenanceCategoryLabel(ticket.category, locale)}
          {ticket.urgent ? ` · ${t("maintenanceUrgentYes")}` : ""}
        </p>
        {ticket.location_status === "pending" ? (
          <p className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-semibold text-amber-900">
              {t("maintenanceLocationPendingBadge")}
            </span>
            {isSuper ? (
              <Link href="/admin/maintenance/locations" className={adminUi.link}>
                {t("maintenanceLocationReview")}
              </Link>
            ) : null}
          </p>
        ) : null}
        <p className="font-semibold text-[var(--ml-ink)]">{ticket.title}</p>
        {ticket.opened_by_email ? (
          <p className="text-xs text-[var(--ml-steel)]">
            {t("maintenanceOpenedBy").replace("{email}", ticket.opened_by_email)}
          </p>
        ) : null}
        {ticket.assigned_worker_id ? (
          <p className="text-sm text-[var(--ml-steel)]">
            {viewerId === ticket.assigned_worker_id
              ? t("maintenanceAssignedToYou")
              : t("maintenanceAssignedToName").replace(
                  "{name}",
                  maintenanceWorkerDisplayName({
                    email: ticket.assigned_worker_email ?? "—",
                    display_name: ticket.assigned_worker_display_name,
                  })
                )}
          </p>
        ) : null}
        {ticket.status_reason ? (
          <p className="text-sm text-[var(--ml-ink)]">
            <span className="text-[var(--ml-steel)]">{t("maintenanceReason")}: </span>
            {ticket.status_reason}
          </p>
        ) : null}
        <div>
          <p className={adminUi.sectionTitle}>{t("maintenanceDescription")}</p>
          <p className="whitespace-pre-wrap text-sm text-[var(--ml-ink)]">
            {ticket.description}
          </p>
        </div>
      </div>

      {canViewContact ? (
        <div className={`${adminUi.card} ${adminUi.cardPad} mt-6 space-y-2`}>
          <h2 className={adminUi.sectionTitle}>{t("maintenanceTenantContactTitle")}</h2>
          {tenantContact ? (
            <>
              {tenantContact.is_vacant ? (
                <p className="text-sm font-medium text-[var(--ml-pine)]">
                  {t("maintenanceTenantContactVacant")}
                </p>
              ) : null}
              {tenantContact.tenant_name ? (
                <p className="font-semibold text-[var(--ml-ink)]">{tenantContact.tenant_name}</p>
              ) : null}
              <p className="text-xs font-semibold uppercase text-[var(--ml-steel)]">
                {t("maintenanceTenantContactPhones")}
              </p>
              {(tenantContact.phones || []).length ? (
                <ul className="space-y-1 text-sm">
                  {tenantContact.phones.map((phone) => (
                    <li key={phone}>
                      <a className="text-[var(--ml-brick)] underline" href={`tel:${phone}`}>
                        {phone}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[var(--ml-steel)]">—</p>
              )}
              <p className="text-xs font-semibold uppercase text-[var(--ml-steel)]">
                {t("maintenanceTenantContactEmails")}
              </p>
              {(tenantContact.emails || []).length ? (
                <ul className="space-y-1 text-sm">
                  {tenantContact.emails.map((email) => (
                    <li key={email}>
                      <a className="text-[var(--ml-brick)] underline" href={`mailto:${email}`}>
                        {email}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[var(--ml-steel)]">—</p>
              )}
            </>
          ) : contactMissing ? (
            <p className="text-sm text-[var(--ml-steel)]">{t("maintenanceTenantContactNone")}</p>
          ) : contactError ? (
            <p className="text-sm text-[var(--ml-brick)]">{contactError}</p>
          ) : (
            <p className="text-sm text-[var(--ml-steel)]">{t("loading")}</p>
          )}
        </div>
      ) : null}

      <div className={`${adminUi.card} ${adminUi.cardPad} mt-6`}>
        <h2 className={adminUi.sectionTitle}>{t("maintenanceIssuePhotos")}</h2>
        {renderPhotoGrid(issuePhotos)}
        {!["closed", "declined"].includes(ticket.status) ? (
          <MaintenancePhotoInputs
            variant="detail"
            disabled={uploadBusy}
            multipleBrowse
            onFiles={(files) => void onPhoto(files, "issue")}
            t={t}
          />
        ) : null}
      </div>

      <div className={`${adminUi.card} ${adminUi.cardPad} mt-6`}>
        <h2 className={adminUi.sectionTitle}>{t("maintenanceCompletionPhotos")}</h2>
        {renderPhotoGrid(completionPhotos)}
        {isAssignee && ticket.status === "in_progress" ? (
          <MaintenancePhotoInputs
            variant="detail"
            disabled={uploadBusy}
            multipleBrowse
            onFiles={(files) => void onPhoto(files, "completion")}
            t={t}
          />
        ) : null}
        {uploadBusy ? (
          <p className="mt-2 text-xs text-[var(--ml-steel)]">{t("maintenanceUploading")}</p>
        ) : null}
      </div>

      {canAssign && (ticket.status === "open" || ticket.status === "acknowledged") ? (
        <div className={`${adminUi.card} ${adminUi.cardPad} mt-6 space-y-4`}>
          <h2 className={adminUi.sectionTitle}>{t("maintenanceAssignTitle")}</h2>
          <p className="text-sm text-[var(--ml-steel)]">{t("maintenanceAssignHint")}</p>
          <label className="block text-sm text-[var(--ml-steel)]">
            {t("maintenanceSelectWorker")}
            <select
              className={adminUi.input}
              value={workerId}
              onChange={(e) => setWorkerId(e.target.value ? Number(e.target.value) : "")}
              disabled={mmBusy}
            >
              <option value="">{t("maintenanceSelectWorker")}</option>
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {maintenanceWorkerPickerLabel(w)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={adminUi.btnPrimary}
            disabled={mmBusy || workerId === ""}
            onClick={() => void onAssign()}
          >
            {t("maintenanceAssignSubmit")}
          </button>
        </div>
      ) : null}

      {isAssignee && ticket.status === "scheduled" ? (
        <div className={`${adminUi.card} ${adminUi.cardPad} mt-6 space-y-4`}>
          <h2 className={adminUi.sectionTitle}>{t("maintenanceWorkerStartTitle")}</h2>
          <button
            type="button"
            className={adminUi.btnPrimary}
            disabled={workerBusy || rescheduleOpen}
            onClick={() => {
              setWorkerBusy(true);
              setError(null);
              void getBrowserPunchGps()
                .then((gps) => startMaintenanceJob(ticketId, gps))
                .then((updated) => {
                  setTicket(updated);
                  setRescheduleOpen(false);
                  setMessage(t("maintenanceDecisionSaved"));
                })
                .catch((e) =>
                  setError(formatAdminFetchError(e, locale, t("maintenanceError")))
                )
                .finally(() => setWorkerBusy(false));
            }}
          >
            {t("maintenanceWorkerStartSubmit")}
          </button>
        </div>
      ) : null}

      {isAssignee && ticket.status === "scheduled" && !rescheduleOpen ? (
        <div className={`${adminUi.card} ${adminUi.cardPad} mt-6 space-y-3`}>
          <h2 className={adminUi.sectionTitle}>{t("maintenanceProposeVisitScheduled")}</h2>
          {ticket.visit_window_start && ticket.visit_window_end ? (
            <p className="text-sm text-[var(--ml-ink)]">
              {new Date(ticket.visit_window_start).toLocaleString()} –{" "}
              {new Date(ticket.visit_window_end).toLocaleString()}
            </p>
          ) : null}
          {ticket.visit_vacant ? (
            <p className="text-sm text-[var(--ml-steel)]">{t("maintenanceProposeVisitVacant")}</p>
          ) : ticket.visit_notify_email ? (
            <p className="text-sm text-[var(--ml-steel)]">{ticket.visit_notify_email}</p>
          ) : null}
          {tenantNotHomeEntryAllowed(ticket.tenant_reply) ? (
            <p className="text-sm font-medium text-[#8b4513]">
              {t("maintenanceTenantNotHomeEntry")}
            </p>
          ) : null}
          <button
            type="button"
            className={adminUi.btnSecondary}
            onClick={() => setRescheduleOpen(true)}
          >
            {t("maintenanceProposeVisitReschedule")}
          </button>
        </div>
      ) : null}

      {isAssignee &&
      (ticket.status === "assigned" ||
        ticket.status === "awaiting_tenant" ||
        ticket.status === "waiting" ||
        (ticket.status === "scheduled" && rescheduleOpen)) ? (
        <div className={`${adminUi.card} ${adminUi.cardPad} mt-6 space-y-4`}>
          <h2 className={adminUi.sectionTitle}>
            {ticket.status === "scheduled"
              ? t("maintenanceProposeVisitReschedule")
              : t("maintenanceProposeVisitTitle")}
          </h2>
          <p className="text-sm text-[var(--ml-steel)]">{t("maintenanceProposeVisitHint")}</p>
          {ticket.status === "awaiting_tenant" ? (
            <p className="text-sm text-[var(--ml-steel)]">
              {ticket.tenant_reply === "no"
                ? t("maintenanceProposeVisitDeclined")
                : t("maintenanceProposeVisitWaiting")}
            </p>
          ) : null}
          {ticket.status === "waiting" ? (
            <p className="text-sm text-[var(--ml-steel)]">
              {t("maintenanceProposeVisitNextVisit")}
            </p>
          ) : null}
          {ticket.status === "scheduled" ? (
            <button
              type="button"
              className="text-sm underline text-[var(--ml-steel)]"
              onClick={() => setRescheduleOpen(false)}
              disabled={workerBusy}
            >
              {t("maintenanceProposeVisitCancelReschedule")}
            </button>
          ) : null}
          <label className="flex items-center gap-2 text-sm text-[var(--ml-ink)]">
            <input
              type="checkbox"
              checked={visitVacant}
              onChange={(e) => setVisitVacant(e.target.checked)}
            />
            {t("maintenanceProposeVisitVacant")}
          </label>
          {!visitVacant ? (
            <label className="block text-sm text-[var(--ml-steel)]">
              {t("maintenanceProposeVisitEmail")}
              <input
                className={adminUi.input}
                type="email"
                value={visitEmail}
                onChange={(e) => setVisitEmail(e.target.value)}
              />
            </label>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-[var(--ml-steel)]">
              {t("maintenanceProposeVisitStart")}
              <input
                className={adminUi.input}
                type="datetime-local"
                value={visitStart}
                onChange={(e) => setVisitStart(e.target.value)}
              />
            </label>
            <label className="block text-sm text-[var(--ml-steel)]">
              {t("maintenanceProposeVisitEnd")}
              <input
                className={adminUi.input}
                type="datetime-local"
                value={visitEnd}
                onChange={(e) => setVisitEnd(e.target.value)}
              />
            </label>
          </div>
          <button
            type="button"
            className={adminUi.btnPrimary}
            disabled={workerBusy || (!visitVacant && !visitEmail.trim())}
            onClick={() => {
              setWorkerBusy(true);
              setError(null);
              proposeMaintenanceVisit(ticketId, {
                window_start: new Date(visitStart).toISOString(),
                window_end: new Date(visitEnd).toISOString(),
                vacant: visitVacant,
                notify_email: visitVacant ? null : visitEmail.trim(),
                locale,
              })
                .then((updated) => {
                  setTicket(updated);
                  setRescheduleOpen(false);
                  setMessage(t("maintenanceDecisionSaved"));
                })
                .catch((e) =>
                  setError(formatAdminFetchError(e, locale, t("maintenanceError")))
                )
                .finally(() => setWorkerBusy(false));
            }}
          >
            {t("maintenanceProposeVisitSubmit")}
          </button>
          {ticket.status === "assigned" ? (
            <p className="text-xs text-[var(--ml-steel)]">
              {t("maintenanceWorkerStartNeedSchedule")}
            </p>
          ) : null}
        </div>
      ) : null}

      {isAssignee && ticket.status === "in_progress" ? (
        <div className={`${adminUi.card} ${adminUi.cardPad} mt-6 space-y-4`}>
          <h2 className={adminUi.sectionTitle}>{t("maintenanceWorkerCompleteTitle")}</h2>
          <p className="text-sm text-[var(--ml-steel)]">{t("maintenanceWorkerCompleteHint")}</p>
          <button
            type="button"
            className={adminUi.btnPrimary}
            disabled={workerBusy || completionPhotos.length < 1}
            onClick={() => {
              setWorkerBusy(true);
              setError(null);
              void getBrowserPunchGps()
                .then((gps) => completeMaintenanceJob(ticketId, gps))
                .then((updated) => {
                  setTicket(updated);
                  setMessage(t("maintenanceDecisionSaved"));
                })
                .catch((e) =>
                  setError(formatAdminFetchError(e, locale, t("maintenanceError")))
                )
                .finally(() => setWorkerBusy(false));
            }}
          >
            {t("maintenanceWorkerCompleteSubmit")}
          </button>
        </div>
      ) : null}

      {canClose && ticket.status === "pending_manager_close" ? (
        <div className={`${adminUi.card} ${adminUi.cardPad} mt-6 space-y-4`}>
          <h2 className={adminUi.sectionTitle}>{t("maintenanceApproveCloseTitle")}</h2>
          <button
            type="button"
            className={adminUi.btnPrimary}
            disabled={mmBusy}
            onClick={() => {
              setMmBusy(true);
              setError(null);
              approveMaintenanceClose(ticketId)
                .then((updated) => {
                  setTicket(updated);
                  setMessage(t("maintenanceDecisionSaved"));
                })
                .catch((e) =>
                  setError(formatAdminFetchError(e, locale, t("maintenanceError")))
                )
                .finally(() => setMmBusy(false));
            }}
          >
            {t("maintenanceApproveCloseSubmit")}
          </button>
        </div>
      ) : null}

      {showOwnerPanel ? (
        <div className={`${adminUi.card} ${adminUi.cardPad} mt-6 space-y-4`}>
          <div>
            <h2 className={adminUi.sectionTitle}>{t("maintenanceOwnerTitle")}</h2>
            <p className="text-sm text-[var(--ml-steel)]">{t("maintenanceOwnerSubtitle")}</p>
          </div>
          <label className="block text-sm text-[var(--ml-steel)]">
            {t("maintenanceOwnerReasonLabel")}
            <textarea
              rows={3}
              className={adminUi.input}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={decisionBusy}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={adminUi.btnPrimary}
              disabled={decisionBusy}
              onClick={() => void onDecision("approve")}
            >
              {t("maintenanceApprove")}
            </button>
            <button
              type="button"
              className={adminUi.btnDanger}
              disabled={decisionBusy}
              onClick={() => void onDecision("decline")}
            >
              {t("maintenanceDecline")}
            </button>
            <button
              type="button"
              className={adminUi.btnSecondary}
              disabled={decisionBusy}
              onClick={() => void onDecision("hold")}
            >
              {t("maintenanceHold")}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
