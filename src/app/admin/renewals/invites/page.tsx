"use client";

import { useEffect, useMemo, useState } from "react";
import {
  adminMe,
  listBuildingsAdmin,
  type AdminUser,
  type BuildingAdmin,
} from "@/lib/adminApi";
import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import {
  buildingsForApplicationsUser,
  canAccessRenewalVisits,
} from "@/lib/maintenanceAdmin";
import {
  getBookingInvite,
  previewBookingInvites,
  sendBookingInvites,
  type BookingInvitePreview,
  type BookingInviteSendResponse,
} from "@/lib/renewalBookingApi";
import {
  formatInviteSendSummary,
  inviteResultCopyUrl,
  inviteSendRowLabel,
  joinList,
  skipReasonLabel,
} from "@/lib/renewalVisitHelpers";
import { VisitAdminTabs } from "../VisitAdminTabs";
import { useAdminLocaleContext } from "../../AdminLocaleContext";

export default function RenewalInvitesPage() {
  const { locale } = useAdminLocaleContext();
  const [me, setMe] = useState<AdminUser | null>(null);
  const [buildings, setBuildings] = useState<BuildingAdmin[]>([]);
  const [buildingId, setBuildingId] = useState<number | "">("");
  const [preview, setPreview] = useState<BookingInvitePreview | null>(null);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [result, setResult] = useState<BookingInviteSendResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewing, setPreviewing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const user = await adminMe();
        if (cancelled) return;
        setMe(user);
        if (!canAccessRenewalVisits(user)) {
          setError("You do not have access to booking invites.");
          return;
        }
        const all = await listBuildingsAdmin();
        if (cancelled) return;
        const scoped = buildingsForApplicationsUser(user, all);
        setBuildings(scoped);
        if (scoped.length === 1) setBuildingId(scoped[0].id);
      } catch (e) {
        if (!cancelled) {
          setError(formatAdminFetchError(e, "en", "Unable to load buildings"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedIds = useMemo(() => {
    if (!preview) return [];
    return preview.eligible
      .filter((row) => checked[row.renewal_id] !== false)
      .map((row) => row.renewal_id);
  }, [preview, checked]);

  const resultById = useMemo(() => {
    const map = new Map<number, BookingInviteSendResponse["results"][number]>();
    for (const row of result?.results ?? []) map.set(row.renewal_id, row);
    return map;
  }, [result]);

  const loadPreview = async (id: number) => {
    setPreviewing(true);
    setError(null);
    try {
      const next = await previewBookingInvites(id);
      setPreview(next);
      const nextChecked: Record<number, boolean> = {};
      for (const row of next.eligible) nextChecked[row.renewal_id] = true;
      setChecked(nextChecked);
    } catch (e) {
      setPreview(null);
      setError(formatAdminFetchError(e, "en", "Unable to load invite preview"));
    } finally {
      setPreviewing(false);
    }
  };

  useEffect(() => {
    if (buildingId === "") {
      setPreview(null);
      setResult(null);
      return;
    }
    setResult(null);
    void loadPreview(buildingId);
    // Load when the building changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildingId]);

  const copyInviteLink = async (renewalId: number, url: string | null) => {
    try {
      let nextUrl = url;
      if (!nextUrl) {
        const invite = await getBookingInvite(renewalId);
        nextUrl = invite.url;
      }
      if (!nextUrl) return;
      await navigator.clipboard.writeText(nextUrl);
      setCopiedId(renewalId);
      window.setTimeout(() => {
        setCopiedId((current) => (current === renewalId ? null : current));
      }, 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const sendSelected = async () => {
    if (selectedIds.length === 0) return;
    setSending(true);
    setError(null);
    try {
      const next = await sendBookingInvites(selectedIds);
      setResult(next);
      setConfirmOpen(false);
      if (buildingId !== "") await loadPreview(buildingId);
      setResult(next);
    } catch (e) {
      setError(formatAdminFetchError(e, "en", "Unable to send booking invites"));
    } finally {
      setSending(false);
    }
  };

  if (me && !canAccessRenewalVisits(me)) {
    return (
      <div>
        <h1 className={adminUi.pageTitle}>
          {locale === "fr" ? "Planification" : "Scheduling"}
        </h1>
        <p className={`${adminUi.alertError} mt-4`}>
          You do not have access to booking invites.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className={adminUi.pageTitle}>
        {locale === "fr" ? "Planification" : "Scheduling"}
      </h1>
      <p className={adminUi.pageSubtitle}>
        Preview eligible renewals, then send tenants a link to pick a visit time.
      </p>
      <div className="mt-5">
        <VisitAdminTabs />
      </div>

      {error ? <p className={`${adminUi.alertError} mb-4`}>{error}</p> : null}
      {result ? (
        <p className={`${adminUi.alertSuccess} mb-4`}>
          {formatInviteSendSummary(result.sent, result.failed)}
        </p>
      ) : null}

      {loading ? <p className={adminUi.empty}>Loading buildings…</p> : null}

      {!loading ? (
        <label className="mb-6 block max-w-md">
          <span className={adminUi.fieldLabel}>Building</span>
          <select
            className={adminUi.input}
            value={buildingId}
            onChange={(e) =>
              setBuildingId(e.target.value ? Number(e.target.value) : "")
            }
          >
            <option value="">Choose a building</option>
            {buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {previewing ? <p className={adminUi.empty}>Loading preview…</p> : null}

      {preview && !previewing ? (
        <div className="space-y-6">
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className={adminUi.sectionTitle}>Eligible renewals</h2>
              {me?.is_super_admin ? (
                <button
                  type="button"
                  className={adminUi.btnPrimary}
                  disabled={selectedIds.length === 0 || sending}
                  onClick={() => setConfirmOpen(true)}
                >
                  Send booking invites ({selectedIds.length})
                </button>
              ) : null}
            </div>
            {preview.eligible.length === 0 ? (
              <p className={adminUi.empty}>No renewals are ready for a booking invite.</p>
            ) : (
              <div className={adminUi.tableWrap}>
                <table className={adminUi.table}>
                  <thead>
                    <tr>
                      <th>Send</th>
                      <th>Unit</th>
                      <th>Tenants</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Language</th>
                      <th>Channel</th>
                      {result ? <th>Result</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.eligible.map((row) => {
                      const sendResult = resultById.get(row.renewal_id);
                      return (
                        <tr key={row.renewal_id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={checked[row.renewal_id] !== false}
                              onChange={(e) =>
                                setChecked((current) => ({
                                  ...current,
                                  [row.renewal_id]: e.target.checked,
                                }))
                              }
                              aria-label={`Select unit ${row.unit_number}`}
                            />
                          </td>
                          <td>{row.unit_number}</td>
                          <td>{joinList(row.tenant_names)}</td>
                          <td>{joinList(row.emails)}</td>
                          <td>{joinList(row.phones)}</td>
                          <td>{row.language || "—"}</td>
                          <td>{row.channel || "—"}</td>
                          {result ? (
                            <td>
                              <div className="flex flex-wrap items-center gap-2">
                                <span>
                                  {sendResult ? inviteSendRowLabel(sendResult) : "—"}
                                </span>
                                {sendResult && inviteResultCopyUrl(sendResult) ? (
                                  <button
                                    type="button"
                                    className={adminUi.btnGhost}
                                    onClick={() =>
                                      void copyInviteLink(
                                        row.renewal_id,
                                        inviteResultCopyUrl(sendResult)
                                      )
                                    }
                                  >
                                    {copiedId === row.renewal_id
                                      ? locale === "fr"
                                        ? "Lien copié"
                                        : "Link copied"
                                      : locale === "fr"
                                        ? "Copier le lien"
                                        : "Copy link"}
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {result ? (
              <ul className={`${adminUi.list} mt-3`}>
                {result.results.map((row) => {
                  const copyUrl = inviteResultCopyUrl(row);
                  return (
                    <li
                      key={row.renewal_id}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span>
                        Renewal {row.renewal_id}: {inviteSendRowLabel(row)}
                      </span>
                      {row.ok ? (
                        <button
                          type="button"
                          className={adminUi.btnGhost}
                          onClick={() => void copyInviteLink(row.renewal_id, copyUrl)}
                        >
                          {copiedId === row.renewal_id
                            ? locale === "fr"
                              ? "Lien copié"
                              : "Link copied"
                            : locale === "fr"
                              ? "Copier le lien"
                              : "Copy link"}
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>

          <section>
            <h2 className={adminUi.sectionTitle}>Skipped</h2>
            {preview.skipped.length === 0 ? (
              <p className={`${adminUi.empty} mt-2`}>No skipped renewals.</p>
            ) : (
              <ul className={`${adminUi.list} mt-3`}>
                {preview.skipped.map((row) => (
                  <li key={row.renewal_id}>
                    <p className="font-medium">
                      Unit {row.unit_number}
                      {row.tenant_names.length ? ` · ${joinList(row.tenant_names)}` : ""}
                    </p>
                    <p className="mt-1 text-sm text-[var(--ml-steel)]">
                      {skipReasonLabel(row.reason)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      {confirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Send booking invites"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="w-full bg-[var(--ml-card)] p-5 shadow-xl sm:max-w-md sm:rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold">Send booking invites?</h2>
            <p className="mt-2 text-sm text-[var(--ml-steel)]">
              {selectedIds.length} tenant{selectedIds.length === 1 ? "" : "s"} will get a
              link to pick a visit time.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                className={adminUi.btnSecondary}
                disabled={sending}
                onClick={() => setConfirmOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={adminUi.btnPrimary}
                disabled={sending}
                onClick={() => void sendSelected()}
              >
                {sending ? "Sending…" : `Send booking invites (${selectedIds.length})`}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
