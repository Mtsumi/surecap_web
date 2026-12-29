"use client";

import { useEffect, useRef, useState } from "react";
import { adminMe } from "@/lib/adminApi";
import { adminUi } from "@/lib/adminUi";
import {
  cancelRenewalConfirmation,
  getRenewalConfirmation,
  openRenewalConfirmationPreview,
  remindRenewalConfirmation,
  sendRenewalConfirmation,
} from "@/lib/renewalConfirmationApi";
import {
  confirmationAwaitingSignatures,
  confirmationCanCancel,
  confirmationCanRemind,
  confirmationHasPreviousUploadSend,
  confirmationCanSend,
  confirmationLastSendCancelled,
  confirmationMissingEmails,
  confirmationPlainStatus,
  confirmationSendBlocked,
  confirmationSignedProgress,
  confirmationSignedByUpload,
  confirmationSignerChipLabel,
  confirmationFileLabel,
  confirmationTenants,
  splitConfirmationFiles,
  type RenewalConfirmationFile,
  type RenewalConfirmationPrep,
} from "@/lib/renewalConfirmationHelpers";
import { formatActivityDateTime } from "@/lib/renewalPilotHelpers";
import { openRenewalFileInline } from "@/lib/renewalPilotApi";

const COPY = {
  en: {
    title: "Confirmation",
    status: "Status",
    loading: "Loading confirmation…",
    loadError: "Unable to load confirmation",
    signedProgress: "{signed} of {total} signed",
    lastCancelled: "Last send cancelled, you can send again",
    lastCancelledReadOnly: "Last send cancelled",
    waiting: "Waiting for signatures",
    signedAll: "Signed by all tenants",
    signedUpload: "Signed copy uploaded",
    oldDocuseal: "The previous DocuSeal send is still open.",
    cancelOldDocuseal: "Cancel previous DocuSeal send",
    cancelOldDocusealConfirm:
      "Cancel the previous DocuSeal send? The uploaded signed copy will be kept.",
    missingEmails: "These tenants have no email, so the form cannot be sent:",
    noTemplate: "No confirmation form is available for this building and language.",
    files: "Files",
    currentFile: "Current copy",
    previousFiles: "Previous copies ({count})",
    view: "View",
    preview: "Preview form",
    send: "Send confirmation with DocuSeal",
    remind: "Remind unsigned tenants",
    cancel: "Cancel and send again",
    sendConfirm: "Send the confirmation form to:",
    cancelConfirm: "Cancel the current confirmation request? You can send it again after that.",
    previewError: "Unable to open the preview",
    fileError: "Unable to open file",
    actionError: "Unable to update confirmation",
  },
  fr: {
    title: "Confirmation",
    status: "Statut",
    loading: "Chargement de la confirmation…",
    loadError: "Impossible de charger la confirmation",
    signedProgress: "{signed} sur {total} ont signé",
    lastCancelled: "Dernier envoi annulé, vous pouvez renvoyer le formulaire",
    lastCancelledReadOnly: "Dernier envoi annulé",
    waiting: "En attente des signatures",
    signedAll: "Signée par tous les locataires",
    signedUpload: "Copie signée téléversée",
    oldDocuseal: "L'envoi DocuSeal précédent est encore ouvert.",
    cancelOldDocuseal: "Annuler l'envoi DocuSeal précédent",
    cancelOldDocusealConfirm:
      "Annuler l'envoi DocuSeal précédent ? La copie signée téléversée sera conservée.",
    missingEmails:
      "Ces locataires n'ont pas de courriel, le formulaire ne peut pas être envoyé :",
    noTemplate:
      "Aucun formulaire de confirmation n'est disponible pour cet immeuble et cette langue.",
    files: "Fichiers",
    currentFile: "Copie actuelle",
    previousFiles: "Copies précédentes ({count})",
    view: "Voir",
    preview: "Aperçu du formulaire",
    send: "Envoyer la confirmation avec DocuSeal",
    remind: "Relancer les locataires non signés",
    cancel: "Annuler et renvoyer",
    sendConfirm: "Envoyer le formulaire de confirmation à :",
    cancelConfirm:
      "Annuler la demande de confirmation en cours? Vous pourrez la renvoyer ensuite.",
    previewError: "Impossible d'ouvrir l'aperçu",
    fileError: "Impossible d'ouvrir le fichier",
    actionError: "Impossible de mettre à jour la confirmation",
  },
} as const;

function chipClass(status: string): string {
  const key = status.trim().toLowerCase();
  if (key === "signed") {
    return "inline-flex shrink-0 rounded-md border border-[#c8e6d4] bg-[#e4f3eb] px-2 py-0.5 text-xs font-semibold text-[var(--ml-pine)]";
  }
  if (key === "opened") {
    return "inline-flex shrink-0 rounded-md border border-[#ecd9b8] bg-[#fbf3e3] px-2 py-0.5 text-xs font-semibold text-[var(--ml-amber)]";
  }
  if (key === "declined") {
    return "inline-flex shrink-0 rounded-md border border-[#e7c4c4] bg-[#fdf5f5] px-2 py-0.5 text-xs font-semibold text-[#7f1d1d]";
  }
  return "inline-flex shrink-0 rounded-md border border-[var(--ml-line)] bg-[#f4f3ef] px-2 py-0.5 text-xs font-semibold text-[var(--ml-steel)]";
}

export function RenewalConfirmationSection({
  renewalId,
  refreshKey = 0,
  onChanged,
  onSynced,
}: {
  renewalId: number;
  refreshKey?: number;
  onChanged?: () => void;
  onSynced?: () => void;
}) {
  const locale = "en" as const;
  const t = COPY[locale];
  const [prep, setPrep] = useState<RenewalConfirmationPrep | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const loadedIdRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const versionRef = useRef(0);
  const prepRef = useRef<RenewalConfirmationPrep | null>(null);
  const onSyncedRef = useRef(onSynced);
  onSyncedRef.current = onSynced;

  async function load(isCancelled?: () => boolean) {
    const requestedId = renewalId;
    versionRef.current += 1;
    const stale = () =>
      Boolean(isCancelled?.()) || loadedIdRef.current !== requestedId;
    setError(null);
    try {
      const next = await getRenewalConfirmation(requestedId);
      if (stale()) return;
      prepRef.current = next;
      setPrep(next);
      try {
        const me = await adminMe();
        if (stale()) return;
        setIsSuperAdmin(Boolean(me.is_super_admin));
      } catch (e) {
        if (stale()) return;
        setIsSuperAdmin(false);
        setError(e instanceof Error ? e.message : t.loadError);
      }
    } catch (e) {
      if (stale()) return;
      setError(e instanceof Error ? e.message : t.loadError);
    } finally {
      if (!stale()) setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    const switching = loadedIdRef.current !== renewalId;
    loadedIdRef.current = renewalId;
    if (switching) {
      setLoading(true);
      setPrep(null);
      prepRef.current = null;
    }
    void load(() => cancelled);
    return () => {
      cancelled = true;
    };
    // Reload when the drawer unit changes or Activity is bumped after an action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renewalId, refreshKey]);

  const awaitingSignatures = confirmationAwaitingSignatures(prep);

  useEffect(() => {
    if (!awaitingSignatures) return;
    let stopped = false;
    let inFlight = false;
    let timer: number | undefined;
    const requestedId = renewalId;

    const active = () =>
      document.visibilityState === "visible" && document.hasFocus();

    const clear = () => {
      if (timer !== undefined) window.clearInterval(timer);
      timer = undefined;
    };

    const poll = async () => {
      if (stopped || inFlight || busyRef.current || !active()) return;
      if (!confirmationAwaitingSignatures(prepRef.current)) return;
      inFlight = true;
      const version = versionRef.current;
      try {
        const next = await getRenewalConfirmation(requestedId);
        if (
          stopped ||
          busyRef.current ||
          loadedIdRef.current !== requestedId ||
          version !== versionRef.current
        ) {
          return;
        }
        const changed = JSON.stringify(prepRef.current) !== JSON.stringify(next);
        if (changed) {
          prepRef.current = next;
          setPrep(next);
          onSyncedRef.current?.();
        }
        if (!confirmationAwaitingSignatures(next)) clear();
      } catch {
        // Keep the current details and try again on the next interval.
      } finally {
        inFlight = false;
      }
    };

    const sync = (refresh: boolean) => {
      clear();
      if (stopped || !active()) return;
      if (!confirmationAwaitingSignatures(prepRef.current)) return;
      timer = window.setInterval(() => void poll(), 15000);
      if (refresh) void poll();
    };

    const onFocus = () => sync(true);
    const onBlur = () => {
      if (!active()) clear();
    };
    const onVisibility = () => sync(active());

    sync(false);
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      clear();
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [awaitingSignatures, renewalId]);

  async function runAction(action: () => Promise<unknown>) {
    if (busyRef.current) return;
    busyRef.current = true;
    versionRef.current += 1;
    const actionRenewalId = renewalId;
    setBusy(true);
    setError(null);
    try {
      await action();
      if (loadedIdRef.current !== actionRenewalId) return;
      await load();
      if (loadedIdRef.current !== actionRenewalId) return;
      onChanged?.();
    } catch (e) {
      if (loadedIdRef.current !== actionRenewalId) return;
      setError(e instanceof Error ? e.message : t.actionError);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const tenants = prep ? confirmationTenants(prep) : [];
  const progress = prep ? confirmationSignedProgress(prep) : { signed: 0, total: 0 };
  const missing = prep ? confirmationMissingEmails(prep) : [];
  const sendBlocked = prep ? confirmationSendBlocked(prep) : true;
  const showSend = Boolean(isSuperAdmin && prep && confirmationCanSend(prep));
  const showRemind = Boolean(isSuperAdmin && prep && confirmationCanRemind(prep));
  const showCancel = Boolean(isSuperAdmin && prep && confirmationCanCancel(prep));
  const showPreview = Boolean(isSuperAdmin && prep);
  const { current: currentFile, previous: previousFiles } = prep
    ? splitConfirmationFiles(prep)
    : { current: null, previous: [] as RenewalConfirmationFile[] };
  const lastCancelled = prep ? confirmationLastSendCancelled(prep) : false;
  const signedUpload = prep ? confirmationSignedByUpload(prep) : false;
  const cancelOldDocuseal = Boolean(
    isSuperAdmin && prep && confirmationHasPreviousUploadSend(prep)
  );
  const fullySigned = Boolean(
    prep &&
      (prep.confirmation_status === "signed" || prep.docuseal?.status === "completed")
  );
  const statusText = !prep
    ? ""
    : signedUpload
      ? t.signedUpload
      : lastCancelled
        ? isSuperAdmin && confirmationCanSend(prep)
          ? t.lastCancelled
          : t.lastCancelledReadOnly
        : fullySigned
          ? t.signedAll
          : awaitingSignatures
            ? t.waiting
            : confirmationPlainStatus(prep.confirmation_status);

  function renderFile(file: RenewalConfirmationFile, isCurrent: boolean) {
    const label = confirmationFileLabel(file, locale);
    const name = (file.original_filename || "").toLowerCase();
    const image =
      file.content_type?.toLowerCase().startsWith("image/") ||
      (!file.content_type && /\.(jpe?g|png|gif|webp|heic|heif)$/.test(name));
    return (
      <div
        className={
          "flex items-center gap-3 rounded-md border border-[var(--ml-line)] px-3 py-3 text-sm " +
          (isCurrent ? "bg-[#f7f6f2]" : "bg-white")
        }
      >
        <span
          aria-hidden="true"
          className={
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-md " +
            (isCurrent ? "bg-[#e4f3eb] text-[var(--ml-pine)]" : "bg-[#f4f3ef] text-slate-600")
          }
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {image ? (
              <>
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="m21 15-5-5L5 21" />
              </>
            ) : (
              <>
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6M8 13h8M8 17h6" />
              </>
            )}
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold" title={file.original_filename || label}>
            {label}
          </span>
          <span className="mt-0.5 block text-xs text-slate-600">
            {isCurrent && previousFiles.length > 0 ? t.currentFile + " · " : ""}
            {formatActivityDateTime(file.uploaded_at, locale) ?? "—"}
          </span>
        </span>
        <button
          type="button"
          className={adminUi.link + " shrink-0 px-1 py-2"}
          aria-label={t.view + ", " + label}
          onClick={() => {
            const requestedId = renewalId;
            openRenewalFileInline(requestedId, file.id).catch((e) => {
              if (loadedIdRef.current !== requestedId) return;
              setError(e instanceof Error ? e.message : t.fileError);
            });
          }}
        >
          {t.view}
        </button>
      </div>
    );
  }

  return (
    <section className="mt-6">
      <h3 className="font-bold">{t.title}</h3>
      {loading ? <p className="mt-2 text-sm text-slate-600">{t.loading}</p> : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {prep && !loading ? (
        <article className={`${adminUi.cardPad} mt-3`}>
          <div aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className={adminUi.fieldLabel}>{t.status}</p>
                <p className="mt-2 text-sm font-semibold">{statusText}</p>
              </div>
              {!lastCancelled && !signedUpload ? (
                <p
                  className={
                    "inline-flex shrink-0 items-center rounded-md border px-2.5 py-1 text-sm font-bold " +
                    (progress.total > 0 && progress.signed >= progress.total
                      ? "border-[#c8e6d4] bg-[#e4f3eb] text-[var(--ml-pine)]"
                      : "border-[var(--ml-line)] bg-[#f7f6f2] text-slate-800")
                  }
                >
                  {t.signedProgress
                    .replace("{signed}", String(progress.signed))
                    .replace("{total}", String(progress.total))}
                </p>
              ) : null}
            </div>
            {!lastCancelled && awaitingSignatures && progress.total > 0 ? (
              <div
                role="progressbar"
                aria-label={t.title}
                aria-valuemin={0}
                aria-valuemax={progress.total}
                aria-valuenow={progress.signed}
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--ml-line)]"
              >
                <div
                  className="h-full rounded-full bg-[var(--ml-pine)] transition-[width]"
                  style={{ width: Math.min(100, (progress.signed / progress.total) * 100) + "%" }}
                />
              </div>
            ) : null}
            {tenants.length ? (
              <ul className="mt-3 divide-y divide-[var(--ml-line)] rounded-md border border-[var(--ml-line)] px-3">
                {tenants.map((tenant) => (
                  <li
                    key={tenant.key}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{tenant.name}</span>
                      <span className="block truncate text-xs text-slate-600">
                        {tenant.email?.trim() || "—"}
                      </span>
                    </span>
                    {!lastCancelled ? (
                      <span className={chipClass(tenant.status)}>
                        {confirmationSignerChipLabel(tenant.status, tenant.signed_at, locale)}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {missing.length && !signedUpload ? (
            <p role="status" className={`${adminUi.alertWarn} mt-3`}>
              {t.missingEmails} {missing.join(", ")}
            </p>
          ) : null}
          {prep.docuseal && !prep.docuseal.template_available && !signedUpload ? (
            <p role="status" className={`${adminUi.alertWarn} mt-3`}>
              {t.noTemplate}
            </p>
          ) : null}
          {cancelOldDocuseal ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--ml-line)] bg-[#f7f6f2] px-3 py-2.5 text-sm">
              <p>{t.oldDocuseal}</p>
              <button
                type="button"
                className={adminUi.btnSecondary}
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(t.cancelOldDocusealConfirm)) return;
                  void runAction(() => cancelRenewalConfirmation(renewalId));
                }}
              >
                {t.cancelOldDocuseal}
              </button>
            </div>
          ) : null}
          {currentFile ? (
            <div className="mt-4 border-t border-[var(--ml-line)] pt-4">
              <p className={adminUi.fieldLabel}>{t.files}</p>
              <div className="mt-2">{renderFile(currentFile, true)}</div>
              {previousFiles.length > 0 ? (
                <details key={currentFile.id} className="group mt-2">
                  <summary className="cursor-pointer rounded-md px-1 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ml-pine)]">
                    {t.previousFiles.replace("{count}", String(previousFiles.length))}
                  </summary>
                  <ul className="mt-2 space-y-2">
                    {previousFiles.map((file) => (
                      <li key={file.id}>{renderFile(file, false)}</li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          ) : null}
          {isSuperAdmin ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {showPreview ? (
                <button
                  type="button"
                  className={adminUi.btnSecondary}
                  disabled={busy || prep.docuseal?.template_available === false}
                  onClick={() => {
                    const requestedId = renewalId;
                    openRenewalConfirmationPreview(requestedId).catch((e) => {
                      if (loadedIdRef.current !== requestedId) return;
                      setError(e instanceof Error ? e.message : t.previewError);
                    });
                  }}
                >
                  {t.preview}
                </button>
              ) : null}
              {showSend ? (
                <button
                  type="button"
                  className={adminUi.btnPrimary}
                  disabled={busy || sendBlocked}
                  onClick={() => {
                    const lines = tenants
                      .map(
                        (tenant) =>
                          `${tenant.name} <${tenant.email?.trim() || "—"}>`
                      )
                      .join("\n");
                    if (!window.confirm(`${t.sendConfirm}\n${lines}`)) return;
                    void runAction(() => sendRenewalConfirmation(renewalId));
                  }}
                >
                  {t.send}
                </button>
              ) : null}
              {showRemind ? (
                <button
                  type="button"
                  className={adminUi.btnSecondary}
                  disabled={busy}
                  onClick={() =>
                    void runAction(() => remindRenewalConfirmation(renewalId))
                  }
                >
                  {t.remind}
                </button>
              ) : null}
              {showCancel ? (
                <button
                  type="button"
                  className={adminUi.btnDanger}
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(t.cancelConfirm)) return;
                    void runAction(() => cancelRenewalConfirmation(renewalId));
                  }}
                >
                  {t.cancel}
                </button>
              ) : null}
            </div>
          ) : null}
        </article>
      ) : null}
    </section>
  );
}
