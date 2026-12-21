"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  listFireSafetyBuildings,
  listFireSafetyDocuments,
  uploadFireSafetyDocument,
  type FireSafetyDocType,
  type FireSafetyDocument,
  type TenantDirectoryBuilding,
} from "@/lib/adminApi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { downloadFireSafetyFile, openFireSafetyFile } from "@/lib/fireSafetyFiles";
import { adminUi } from "@/lib/adminUi";
import { useAdminLocaleContext } from "../../AdminLocaleContext";

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDay(iso: string, locale: "fr" | "en"): string {
  const day = iso.slice(0, 10);
  const [y, m, d] = day.split("-").map(Number);
  if (!y || !m || !d) return day;
  return new Date(y, m - 1, d).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function FireSafetyPage() {
  const { t, locale } = useAdminLocaleContext();
  const currentYear = new Date().getFullYear();

  const [buildings, setBuildings] = useState<TenantDirectoryBuilding[]>([]);
  const [buildingId, setBuildingId] = useState<number | null>(null);
  const [buildingsLoading, setBuildingsLoading] = useState(true);
  const [buildingsError, setBuildingsError] = useState<string | null>(null);

  const [docs, setDocs] = useState<FireSafetyDocument[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsError, setDocsError] = useState<string | null>(null);

  const [docType, setDocType] = useState<FireSafetyDocType>("certificat");
  const [year, setYear] = useState(currentYear);
  const [dueDate, setDueDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const typeLabel = (type: FireSafetyDocType) =>
    type === "certificat" ? t("fireSafetyTypeCertificat") : t("fireSafetyTypeAvis");

  useEffect(() => {
    let cancelled = false;
    setBuildingsLoading(true);
    listFireSafetyBuildings()
      .then((rows) => {
        if (cancelled) return;
        setBuildings(rows);
        // Building administrators with one building land straight on it.
        if (rows.length === 1) setBuildingId(rows[0].id);
      })
      .catch((error) => {
        if (!cancelled) {
          setBuildingsError(formatAdminFetchError(error, locale, t("fireSafetyLoadError")));
        }
      })
      .finally(() => {
        if (!cancelled) setBuildingsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [locale, t]);

  const loadDocs = useCallback(
    (id: number) => {
      setDocsLoading(true);
      setDocsError(null);
      return listFireSafetyDocuments(id)
        .then(setDocs)
        .catch((error) => {
          setDocs([]);
          setDocsError(formatAdminFetchError(error, locale, t("fireSafetyLoadError")));
        })
        .finally(() => setDocsLoading(false));
    },
    [locale, t]
  );

  useEffect(() => {
    setDocs([]);
    setUploadMessage(null);
    if (buildingId) void loadDocs(buildingId);
  }, [buildingId, loadDocs]);

  const byYear = useMemo(() => {
    const groups = new Map<number, FireSafetyDocument[]>();
    for (const doc of docs) {
      const list = groups.get(doc.year) ?? [];
      list.push(doc);
      groups.set(doc.year, list);
    }
    return Array.from(groups.entries()).sort((a, b) => b[0] - a[0]);
  }, [docs]);

  const onUpload = async (event: FormEvent) => {
    event.preventDefault();
    if (!buildingId) return;
    if (!file) {
      setUploadMessage({ ok: false, text: t("fireSafetyChooseFile") });
      return;
    }
    setUploading(true);
    setUploadMessage(null);
    try {
      await uploadFireSafetyDocument(buildingId, {
        docType,
        year,
        dueDate: docType === "avis" ? dueDate || null : null,
        file,
      });
      setUploadMessage({ ok: true, text: t("fireSafetyUploaded") });
      setFile(null);
      setDueDate("");
      if (fileInput.current) fileInput.current.value = "";
      await loadDocs(buildingId);
    } catch (error) {
      setUploadMessage({
        ok: false,
        text: formatAdminFetchError(error, locale, t("fireSafetyUploadError")),
      });
    } finally {
      setUploading(false);
    }
  };

  const runFileAction = async (action: () => Promise<void>) => {
    setFileError(null);
    try {
      await action();
    } catch (error) {
      setFileError(formatAdminFetchError(error, locale, t("fireSafetyFileError")));
    }
  };

  const yearOptions = Array.from({ length: 8 }, (_, i) => currentYear + 1 - i);
  const today = todayIso();

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="mb-6">
        <h1 className={adminUi.pageTitle}>{t("fireSafetyTitle")}</h1>
        <p className={adminUi.pageSubtitle}>{t("fireSafetySubtitle")}</p>
      </header>

      <section className={adminUi.cardPad}>
        <label className="block min-w-0 sm:max-w-md">
          <span className="admin-field-label">{t("fireSafetyBuildingLabel")}</span>
          <select
            className={`${adminUi.input} min-h-12`}
            value={buildingId ?? ""}
            disabled={buildingsLoading || buildings.length === 0}
            onChange={(event) => {
              const next = Number(event.target.value);
              setBuildingId(Number.isFinite(next) && next > 0 ? next : null);
            }}
          >
            <option value="">
              {buildingsLoading ? t("loading") : t("fireSafetyBuildingPlaceholder")}
            </option>
            {buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      {buildingsError ? (
        <p className={`${adminUi.alertError} mt-4`} role="alert">
          {buildingsError}
        </p>
      ) : null}

      {!buildingsLoading && !buildingsError && buildings.length === 0 ? (
        <div className={`${adminUi.empty} mt-4`}>{t("fireSafetyNoBuildings")}</div>
      ) : null}

      {buildingId ? (
        <>
          <form
            onSubmit={onUpload}
            className={`${adminUi.cardPad} mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2`}
          >
            <h2 className={`${adminUi.sectionTitle} sm:col-span-2`}>
              {t("fireSafetyUploadTitle")}
            </h2>
            <label className="block min-w-0">
              <span className="admin-field-label">{t("fireSafetyTypeLabel")}</span>
              <select
                className={`${adminUi.input} min-h-12`}
                value={docType}
                onChange={(event) => setDocType(event.target.value as FireSafetyDocType)}
              >
                <option value="certificat">{t("fireSafetyTypeCertificat")}</option>
                <option value="avis">{t("fireSafetyTypeAvis")}</option>
              </select>
            </label>
            <label className="block min-w-0">
              <span className="admin-field-label">{t("fireSafetyYearLabel")}</span>
              <select
                className={`${adminUi.input} min-h-12`}
                value={year}
                onChange={(event) => setYear(Number(event.target.value))}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            {docType === "avis" ? (
              <label className="block min-w-0">
                <span className="admin-field-label">{t("fireSafetyDueLabel")}</span>
                <input
                  className={`${adminUi.input} min-h-12`}
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                />
              </label>
            ) : null}
            <label className="block min-w-0">
              <span className="admin-field-label">{t("fireSafetyFileLabel")}</span>
              <input
                ref={fileInput}
                className={`${adminUi.input} min-h-12`}
                type="file"
                accept="application/pdf,image/*"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </label>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button
                type="submit"
                className={`${adminUi.btnPrimary} min-h-11`}
                disabled={uploading}
              >
                {uploading ? t("fireSafetyUploading") : t("fireSafetyUploadButton")}
              </button>
              {uploadMessage ? (
                <p
                  className={uploadMessage.ok ? adminUi.alertSuccess : adminUi.alertError}
                  role={uploadMessage.ok ? "status" : "alert"}
                >
                  {uploadMessage.text}
                </p>
              ) : null}
            </div>
          </form>

          {docsError ? (
            <p className={`${adminUi.alertError} mt-4`} role="alert">
              {docsError}
            </p>
          ) : null}
          {fileError ? (
            <p className={`${adminUi.alertError} mt-4`} role="alert">
              {fileError}
            </p>
          ) : null}

          {docsLoading ? (
            <div className={`${adminUi.empty} mt-5`} role="status">
              {t("fireSafetyLoading")}
            </div>
          ) : !docsError && docs.length === 0 ? (
            <div className={`${adminUi.empty} mt-5`}>{t("fireSafetyEmpty")}</div>
          ) : (
            <div className="mt-6 space-y-6">
              {byYear.map(([groupYear, items]) => (
                <section key={groupYear}>
                  <h2 className={adminUi.sectionTitle}>{groupYear}</h2>
                  <ul className="mt-2 space-y-3">
                    {items.map((doc) => {
                      const overdue = !!doc.due_date && doc.due_date < today;
                      return (
                        <li
                          key={doc.path}
                          className={`${adminUi.cardPad} flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[var(--ml-ink)]">
                              {typeLabel(doc.doc_type)}
                            </p>
                            <p className="mt-0.5 break-all text-xs text-[var(--ml-steel)]">
                              {doc.filename}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--ml-steel)]">
                              <span>
                                {t("fireSafetyUploadedOn").replace(
                                  "{date}",
                                  formatDay(doc.uploaded_at, locale)
                                )}
                              </span>
                              {doc.due_date ? (
                                <span
                                  className={`rounded-full border px-2 py-0.5 font-semibold ${
                                    overdue
                                      ? "border-red-300 bg-red-50 text-red-700"
                                      : "border-[var(--ml-line)] bg-[var(--ml-paper)]"
                                  }`}
                                >
                                  {t("fireSafetyDue").replace(
                                    "{date}",
                                    formatDay(doc.due_date, locale)
                                  )}
                                  {overdue ? ` · ${t("fireSafetyOverdue")}` : ""}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-2">
                            <button
                              type="button"
                              className={`${adminUi.btnSecondary} min-h-11`}
                              onClick={() =>
                                runFileAction(() => openFireSafetyFile(buildingId, doc.path))
                              }
                            >
                              {t("fireSafetyOpen")}
                            </button>
                            <button
                              type="button"
                              className={`${adminUi.btnGhost} min-h-11`}
                              onClick={() =>
                                runFileAction(() =>
                                  downloadFireSafetyFile(buildingId, doc.path, doc.filename)
                                )
                              }
                            >
                              {t("fireSafetyDownload")}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      ) : !buildingsLoading && buildings.length > 0 ? (
        <div className={`${adminUi.empty} mt-5`}>{t("fireSafetyPickBuilding")}</div>
      ) : null}
    </div>
  );
}
