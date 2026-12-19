"use client";

import { useEffect, useRef, useState } from "react";
import BuildingKeyInstructionsEditor from "@/components/BuildingKeyInstructionsEditor";
import { useAdminLocaleContext } from "../AdminLocaleContext";
import {
  BuildingAdmin,
  UnitAdmin,
  deleteUnitPhoto,
  listBuildingsAdmin,
  listUnitsAdmin,
  reorderUnitPhotos,
  updateBuildingAdmin,
  updateUnitAdmin,
  uploadUnitPhoto,
} from "@/lib/adminApi";
import type { AdminMessageKey } from "@/lib/adminI18n";
import { amenityLabel, formatAmenityValue } from "@/lib/adminI18n";
import type { Locale } from "@/lib/i18n";
import { listingPhotoUrl } from "@/lib/listingDisplay";
import { validatePhoneFormat } from "@/lib/applyValidation";
import PhoneField from "@/app/apply/PhoneField";

import { adminUi } from "@/lib/adminUi";
import { formatAdminFetchError } from "@/lib/adminFetchError";

const inputClass = adminUi.input + " min-w-0 !px-2 !py-2";

function parseRentDraft(draft: string): number | null | "invalid" {
  const trimmed = draft.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  if (Number.isNaN(value) || value < 0) return "invalid";
  return value;
}

function rentMatches(unitRent: number | null, draft: string): boolean {
  const parsed = parseRentDraft(draft);
  if (parsed === "invalid") return false;
  return parsed === unitRent;
}

function PencilIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="h-4 w-4"
      aria-hidden
    >
      <path d="m2.695 14.762-1.262 3.154a.5.5 0 0 0 .65.65l3.155-1.262a4 4 0 0 0 1.343-.885L17.5 5.501a2.121 2.121 0 0 0-3-3L3.58 13.419a4 4 0 0 0-.885 1.343Z" />
    </svg>
  );
}

function ForRentBadge({
  forRent,
  t,
}: {
  forRent: boolean;
  t: (key: AdminMessageKey) => string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 rounded px-2 py-0.5 text-xs font-medium ${
        forRent
          ? "bg-[var(--ml-pine)] text-white"
          : "border border-[var(--ml-line)] text-[var(--ml-steel)]"
      }`}
    >
      {forRent ? t("buildingsForRent") : t("buildingsNotForRent")}
    </span>
  );
}

type BuildingJanitorSectionProps = {
  building: BuildingAdmin;
  onUpdated: (building: BuildingAdmin) => void;
  onError: (message: string) => void;
  t: (key: AdminMessageKey) => string;
  locale: Locale;
};

function BuildingJanitorSection({
  building,
  onUpdated,
  onError,
  t,
  locale,
}: BuildingJanitorSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [emailDraft, setEmailDraft] = useState(building.janitor_email ?? "");
  const [phoneDraft, setPhoneDraft] = useState(building.janitor_phone ?? "");
  const [saving, setSaving] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEditing) {
      setEmailDraft(building.janitor_email ?? "");
      setPhoneDraft(building.janitor_phone ?? "");
    }
  }, [building.id, building.janitor_email, building.janitor_phone, isEditing]);

  const startEdit = () => {
    setEmailDraft(building.janitor_email ?? "");
    setPhoneDraft(building.janitor_phone ?? "");
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setEmailDraft(building.janitor_email ?? "");
    setPhoneDraft(building.janitor_phone ?? "");
    setIsEditing(false);
  };

  const saveJanitorContact = async () => {
    const nextEmail = emailDraft.trim();
    const nextPhone = phoneDraft.trim();
    const currentEmail = (building.janitor_email ?? "").trim();
    const currentPhone = (building.janitor_phone ?? "").trim();
    if (nextEmail === currentEmail && nextPhone === currentPhone) {
      setIsEditing(false);
      return;
    }

    if (nextEmail && !emailInputRef.current?.reportValidity()) {
      onError(t("buildingsInvalidJanitorEmail"));
      return;
    }
    if (nextPhone && validatePhoneFormat(nextPhone)) {
      onError(t("buildingsInvalidJanitorPhone"));
      return;
    }

    setSaving(true);
    try {
      const updated = await updateBuildingAdmin(building.id, {
        janitor_email: nextEmail || null,
        janitor_phone: nextPhone || null,
      });
      onUpdated(updated);
      setIsEditing(false);
    } catch (e) {
      onError(formatAdminFetchError(e, locale, t("buildingsGenericError")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={`${adminUi.card} mt-6 p-4 sm:p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-[var(--ml-ink)]">
            {t("buildingsJanitorSection")}
          </h2>
          <p className="mt-1 text-xs text-[var(--ml-steel)]">
            {t("buildingsJanitorEmailHint")}
          </p>
        </div>
        {!isEditing ? (
          <button
            type="button"
            onClick={startEdit}
            aria-label={t("buildingsEdit")}
            className={adminUi.btnSecondary + " !p-2"}
          >
            <PencilIcon />
          </button>
        ) : null}
      </div>

      {!isEditing ? (
        <dl className="mt-3 space-y-2 text-sm text-[var(--ml-ink)]">
          <div>
            <dt className="admin-field-label">{t("buildingsJanitorEmail")}</dt>
            <dd className="break-all">
              {building.janitor_email?.trim() || t("buildingsJanitorFallback")}
            </dd>
          </div>
          <div>
            <dt className="admin-field-label">{t("buildingsJanitorPhone")}</dt>
            <dd>
              {building.janitor_phone?.trim() || t("buildingsJanitorPhoneEmpty")}
            </dd>
          </div>
        </dl>
      ) : (
        <div className="mt-3 space-y-4">
          <label className="block admin-field-label">
            {t("buildingsJanitorEmail")}
            <input
              ref={emailInputRef}
              type="email"
              value={emailDraft}
              onChange={(e) => setEmailDraft(e.target.value)}
              className={inputClass}
              placeholder="janitor@example.com"
              autoComplete="email"
            />
          </label>
          <div>
            <span className="admin-field-label">{t("buildingsJanitorPhone")}</span>
            <p className="mt-1 text-xs text-[var(--ml-steel)]">
              {t("buildingsJanitorPhoneHint")}
            </p>
            <div className="mt-1">
              <PhoneField
                locale={locale}
                value={phoneDraft}
                onChange={setPhoneDraft}
              />
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={cancelEdit}
              disabled={saving}
              className={adminUi.btnSecondary + " w-full sm:w-auto"}
            >
              {t("buildingsCancel")}
            </button>
            <button
              type="button"
              onClick={() => void saveJanitorContact()}
              disabled={saving}
              className={adminUi.btnPrimary + " w-full sm:w-auto"}
            >
              {saving ? t("buildingsSaving") : t("buildingsSave")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

type BuildingVericlockSectionProps = {
  building: BuildingAdmin;
  onUpdated: (building: BuildingAdmin) => void;
  onError: (message: string) => void;
  t: (key: AdminMessageKey) => string;
  locale: Locale;
};

function BuildingVericlockSection({
  building,
  onUpdated,
  onError,
  t,
  locale,
}: BuildingVericlockSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [guidDraft, setGuidDraft] = useState(building.vericlock_job_guid ?? "");
  const [routeDraft, setRouteDraft] = useState(building.vericlock_route_job_guid ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setGuidDraft(building.vericlock_job_guid ?? "");
      setRouteDraft(building.vericlock_route_job_guid ?? "");
    }
  }, [
    building.id,
    building.vericlock_job_guid,
    building.vericlock_route_job_guid,
    isEditing,
  ]);

  const save = async () => {
    const nextJob = guidDraft.trim();
    const nextRoute = routeDraft.trim();
    const currentJob = (building.vericlock_job_guid ?? "").trim();
    const currentRoute = (building.vericlock_route_job_guid ?? "").trim();
    if (nextJob === currentJob && nextRoute === currentRoute) {
      setIsEditing(false);
      return;
    }
    setSaving(true);
    try {
      const updated = await updateBuildingAdmin(building.id, {
        vericlock_job_guid: nextJob || null,
        vericlock_route_job_guid: nextRoute || null,
      });
      onUpdated(updated);
      setIsEditing(false);
    } catch (e) {
      onError(formatAdminFetchError(e, locale, t("buildingsGenericError")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={`${adminUi.card} mt-4 p-4 sm:p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-[var(--ml-ink)]">
            {t("buildingsVericlockSection")}
          </h2>
          <p className="mt-1 text-xs text-[var(--ml-steel)]">
            {t("buildingsVericlockJobGuidHint")}
          </p>
        </div>
        {!isEditing ? (
          <button
            type="button"
            onClick={() => {
              setGuidDraft(building.vericlock_job_guid ?? "");
              setRouteDraft(building.vericlock_route_job_guid ?? "");
              setIsEditing(true);
            }}
            aria-label={t("buildingsEdit")}
            className={adminUi.btnSecondary + " !p-2"}
          >
            <PencilIcon />
          </button>
        ) : null}
      </div>
      {!isEditing ? (
        <div className="mt-3 space-y-3 text-sm text-[var(--ml-ink)]">
          <div>
            <p className="text-xs font-medium text-[var(--ml-steel)]">
              {t("buildingsVericlockJobGuid")}
            </p>
            <p className="break-all">
              {building.vericlock_job_guid?.trim() || t("buildingsVericlockJobGuidEmpty")}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[var(--ml-steel)]">
              {t("buildingsVericlockRouteJobGuid")}
            </p>
            <p className="break-all">
              {building.vericlock_route_job_guid?.trim() ||
                t("buildingsVericlockRouteJobGuidEmpty")}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          <label className="block admin-field-label">
            {t("buildingsVericlockJobGuid")}
            <input
              type="text"
              value={guidDraft}
              onChange={(e) => setGuidDraft(e.target.value)}
              className={inputClass}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              spellCheck={false}
            />
          </label>
          <label className="block admin-field-label">
            {t("buildingsVericlockRouteJobGuid")}
            <input
              type="text"
              value={routeDraft}
              onChange={(e) => setRouteDraft(e.target.value)}
              className={inputClass}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              spellCheck={false}
            />
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setGuidDraft(building.vericlock_job_guid ?? "");
                setRouteDraft(building.vericlock_route_job_guid ?? "");
                setIsEditing(false);
              }}
              disabled={saving}
              className={adminUi.btnSecondary + " w-full sm:w-auto"}
            >
              {t("buildingsCancel")}
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className={adminUi.btnPrimary + " w-full sm:w-auto"}
            >
              {saving ? t("buildingsSaving") : t("buildingsSave")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

type UnitRowProps = {
  unit: UnitAdmin;
  isEditing: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onUpdated: (unit: UnitAdmin) => void;
  onPhotosUpdated: (unit: UnitAdmin) => void;
  onError: (message: string) => void;
  t: (key: AdminMessageKey) => string;
};

const MAX_UNIT_PHOTOS = 12;

function UnitPhotoStrip({
  unit,
  onUpdated,
  onError,
  t,
}: {
  unit: UnitAdmin;
  onUpdated: (unit: UnitAdmin) => void;
  onError: (message: string) => void;
  t: (key: AdminMessageKey) => string;
}) {
  const { locale } = useAdminLocaleContext();
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const photos = unit.photos ?? [];
  const atMax = photos.length >= MAX_UNIT_PHOTOS;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = MAX_UNIT_PHOTOS - photos.length;
    const selected = Array.from(files).slice(0, Math.max(remaining, 0));
    if (selected.length === 0) {
      onError(t("buildingsPhotosMax"));
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setBusy(true);
    try {
      let current = unit;
      for (const file of selected) {
        current = await uploadUnitPhoto(current.id, file);
      }
      onUpdated(current);
    } catch (e) {
      onError(formatAdminFetchError(e, locale, t("buildingsGenericError")));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const move = async (index: number, delta: number) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= photos.length) return;
    const ids = photos.map((photo) => photo.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(nextIndex, 0, moved);
    setBusy(true);
    try {
      onUpdated(await reorderUnitPhotos(unit.id, ids));
    } catch (e) {
      onError(formatAdminFetchError(e, locale, t("buildingsGenericError")));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (photoId: string) => {
    if (!window.confirm(t("buildingsPhotoConfirmDelete"))) return;
    setBusy(true);
    try {
      onUpdated(await deleteUnitPhoto(unit.id, photoId));
    } catch (e) {
      onError(formatAdminFetchError(e, locale, t("buildingsGenericError")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3">
      <p className="admin-field-label">{t("buildingsPhotos")}</p>
      <p className="mt-0.5 text-xs text-[var(--ml-steel)]">{t("buildingsPhotosHint")}</p>
      <ul className="mt-2 flex flex-wrap gap-3">
        {photos.map((photo, index) => (
          <li
            key={photo.id}
            className="w-[7.5rem] overflow-hidden rounded border border-[var(--ml-line)] bg-white"
          >
            <div className="relative aspect-[4/3] bg-[var(--ml-paper)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={listingPhotoUrl(photo.url)}
                alt={photo.filename}
                className="h-full w-full object-cover"
              />
              {index === 0 ? (
                <span className="absolute left-1 top-1 rounded bg-[var(--ml-pine)] px-1.5 py-0.5 text-[10px] font-medium text-white">
                  {t("buildingsPhotoCover")}
                </span>
              ) : null}
            </div>
            <div className="flex items-center justify-between gap-1 px-1 py-1">
              <div className="flex gap-0.5">
                <button
                  type="button"
                  disabled={busy || index === 0}
                  onClick={() => void move(index, -1)}
                  aria-label={t("buildingsPhotoMoveUp")}
                  className={adminUi.btnGhost + " !px-1.5 !py-0.5 text-xs"}
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={busy || index === photos.length - 1}
                  onClick={() => void move(index, 1)}
                  aria-label={t("buildingsPhotoMoveDown")}
                  className={adminUi.btnGhost + " !px-1.5 !py-0.5 text-xs"}
                >
                  ↓
                </button>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void remove(photo.id)}
                aria-label={`${t("buildingsPhotoDelete")} ${photo.filename}`}
                className={adminUi.btnDanger + " !px-1.5 !py-0.5 text-xs"}
              >
                {t("buildingsPhotoDelete")}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
          multiple
          disabled={busy || atMax}
          className="sr-only"
          onChange={(e) => void handleFiles(e.target.files)}
        />
        <button
          type="button"
          disabled={busy || atMax}
          onClick={() => inputRef.current?.click()}
          className={adminUi.btnSecondary + " text-sm"}
        >
          {busy ? t("buildingsPhotoUploading") : t("buildingsPhotoAdd")}
        </button>
        {atMax ? (
          <p className="mt-1 text-xs text-[var(--ml-steel)]">{t("buildingsPhotosMax")}</p>
        ) : null}
      </div>
    </div>
  );
}

function UnitRow({
  unit,
  isEditing,
  onStartEdit,
  onCancelEdit,
  onUpdated,
  onPhotosUpdated,
  onError,
  t,
}: UnitRowProps) {
  const { locale } = useAdminLocaleContext();
  const [rentDraft, setRentDraft] = useState(unit.rent != null ? String(unit.rent) : "");
  const [dateDraft, setDateDraft] = useState(unit.available_date ?? "");
  const [forRentDraft, setForRentDraft] = useState(unit.for_rent);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setRentDraft(unit.rent != null ? String(unit.rent) : "");
      setDateDraft(unit.available_date ?? "");
      setForRentDraft(unit.for_rent);
    }
  }, [unit.id, unit.rent, unit.available_date, unit.for_rent, isEditing]);

  const resetDrafts = () => {
    setRentDraft(unit.rent != null ? String(unit.rent) : "");
    setDateDraft(unit.available_date ?? "");
    setForRentDraft(unit.for_rent);
  };

  const handleCancel = () => {
    resetDrafts();
    onCancelEdit();
  };

  const saveDetails = async () => {
    const rent = parseRentDraft(rentDraft);
    if (rent === "invalid") {
      onError(t("buildingsInvalidRent"));
      return;
    }

    const available_date = dateDraft.trim() || null;
    const unchanged =
      rentMatches(unit.rent, rentDraft) &&
      available_date === unit.available_date &&
      forRentDraft === unit.for_rent;

    if (unchanged) {
      onCancelEdit();
      return;
    }

    setSaving(true);
    try {
      const updated = await updateUnitAdmin(unit.id, {
        rent,
        available_date,
        for_rent: forRentDraft,
      });
      onUpdated(updated);
    } catch (e) {
      onError(formatAdminFetchError(e, locale, t("buildingsGenericError")));
    } finally {
      setSaving(false);
    }
  };

  if (!isEditing) {
    return (
      <li className="px-3 py-3 sm:px-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="font-semibold text-[var(--ml-ink)]">{unit.unit_number}</p>
              <ForRentBadge forRent={unit.for_rent} t={t} />
            </div>
            <dl className="mt-2 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="admin-field-label">{t("buildingsRent")}</dt>
                <dd className="admin-field-value">
                  {unit.rent != null
                    ? `${unit.rent} ${t("buildingsRentSuffix")}`
                    : t("buildingsNotSet")}
                </dd>
              </div>
              <div>
                <dt className="admin-field-label">{t("buildingsAvailableDate")}</dt>
                <dd className="admin-field-value break-words">
                  {unit.available_date || t("buildingsNotSet")}
                </dd>
              </div>
            </dl>
            {unit.amenities && Object.keys(unit.amenities).length > 0 ? (
              <div className="mt-3">
                <p className="admin-field-label">{t("buildingsAmenities")}</p>
                <dl className="mt-1 grid grid-cols-1 gap-x-3 gap-y-1 text-sm sm:grid-cols-2">
                  {Object.entries(unit.amenities).map(([key, value]) => (
                    <div key={key} className="flex justify-between gap-2">
                      <dt className="text-[var(--ml-steel)]">{amenityLabel(locale, key)}</dt>
                      <dd className="admin-field-value text-right">
                        {formatAmenityValue(locale, value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
            <UnitPhotoStrip
              unit={unit}
              onUpdated={onPhotosUpdated}
              onError={onError}
              t={t}
            />
          </div>
          <button
            type="button"
            onClick={onStartEdit}
            aria-label={`${t("buildingsEdit")} ${unit.unit_number}`}
            className={adminUi.btnSecondary + " !p-2"}
          >
            <PencilIcon />
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="border-l-2 border-[var(--ml-ink)] bg-[var(--ml-paper)] px-3 py-4 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-[var(--ml-ink)]">{unit.unit_number}</p>
        <span className="text-xs text-[var(--ml-steel)]">{t("buildingsEdit")}</span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block admin-field-label">
          {t("buildingsRent")}
          <input
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={rentDraft}
            onChange={(e) => setRentDraft(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block admin-field-label">
          {t("buildingsAvailableDate")}
          <input
            type="text"
            value={dateDraft}
            onChange={(e) => setDateDraft(e.target.value)}
            placeholder={t("buildingsAvailablePlaceholder")}
            className={inputClass}
          />
        </label>
      </div>

      <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-[var(--ml-ink)]">
        <input
          type="checkbox"
          checked={forRentDraft}
          onChange={(e) => setForRentDraft(e.target.checked)}
          className="h-4 w-4 rounded border-[var(--ml-line)]"
        />
        {t("buildingsForRent")}
      </label>

      <UnitPhotoStrip
        unit={unit}
        onUpdated={onPhotosUpdated}
        onError={onError}
        t={t}
      />

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={handleCancel}
          disabled={saving}
          className={adminUi.btnSecondary + " w-full sm:w-auto"}
        >
          {t("buildingsCancel")}
        </button>
        <button
          type="button"
          onClick={saveDetails}
          disabled={saving}
          className={adminUi.btnPrimary + " w-full sm:w-auto"}
        >
          {saving ? t("buildingsSaving") : t("buildingsSave")}
        </button>
      </div>
    </li>
  );
}

export default function BuildingsAdminPage() {
  const { t, locale } = useAdminLocaleContext();
  const [buildings, setBuildings] = useState<BuildingAdmin[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [units, setUnits] = useState<UnitAdmin[]>([]);
  const [editingUnitId, setEditingUnitId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingUnits, setLoadingUnits] = useState(false);

  const selectedBuilding = buildings.find((b) => b.id === selectedId) ?? null;

  const handleBuildingUpdated = (updated: BuildingAdmin) => {
    setBuildings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };
  const handleKeyInstructionsSaved = (keyInstructions: string | null) => {
    if (!selectedBuilding) return;
    handleBuildingUpdated({ ...selectedBuilding, key_instructions: keyInstructions });
  };

  useEffect(() => {
    listBuildingsAdmin()
      .then((b) => {
        setBuildings(b);
        if (b.length) setSelectedId(b[0].id);
      })
      .catch((e) =>
        setError(formatAdminFetchError(e, locale, t("buildingsGenericError")))
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setEditingUnitId(null);
    setLoadingUnits(true);
    listUnitsAdmin(selectedId)
      .then(setUnits)
      .catch((e) =>
        setError(formatAdminFetchError(e, locale, t("buildingsGenericError")))
      )
      .finally(() => setLoadingUnits(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const handleUnitUpdated = (updated: UnitAdmin) => {
    setUnits((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    setEditingUnitId(null);
  };

  const handleUnitPhotosUpdated = (updated: UnitAdmin) => {
    setUnits((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
  };

  return (
    <>
      <h1 className={adminUi.pageTitle}>{t("buildingsTitle")}</h1>

      {error && <p className={`${adminUi.alertError} mt-4`}>{error}</p>}

      <div className="-mx-1 mt-6 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
        {buildings.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => {
              setError(null);
              setSelectedId(b.id);
            }}
            className={
              selectedId === b.id ? adminUi.chipActive : adminUi.chip
            }
          >
            {b.name}
          </button>
        ))}
      </div>

      <BuildingKeyInstructionsEditor
        building={selectedBuilding}
        onSaved={handleKeyInstructionsSaved}
      />

      {selectedBuilding ? (
        <>
          <BuildingJanitorSection
            key={`janitor-${selectedBuilding.id}`}
            building={selectedBuilding}
            onUpdated={handleBuildingUpdated}
            onError={setError}
            t={t}
            locale={locale}
          />
          <BuildingVericlockSection
            key={`vericlock-${selectedBuilding.id}`}
            building={selectedBuilding}
            onUpdated={handleBuildingUpdated}
            onError={setError}
            t={t}
            locale={locale}
          />
        </>
      ) : null}

      {loadingUnits && units.length > 0 ? (
        <p className={`${adminUi.empty} mt-6`}>{t("loading")}</p>
      ) : null}

      {units.length === 0 && !loadingUnits ? (
        <p className={`${adminUi.empty} mt-6`}>{t("buildingsEmptyUnits")}</p>
      ) : units.length > 0 ? (
        <ul className={`${adminUi.list} mt-6 ${loadingUnits ? "pointer-events-none opacity-60" : ""}`}>
          {units.map((u) => (
            <UnitRow
              key={u.id}
              unit={u}
              isEditing={editingUnitId === u.id}
              onStartEdit={() => {
                setError(null);
                setEditingUnitId(u.id);
              }}
              onCancelEdit={() => setEditingUnitId(null)}
              onUpdated={handleUnitUpdated}
              onPhotosUpdated={handleUnitPhotosUpdated}
              onError={setError}
              t={t}
            />
          ))}
        </ul>
      ) : null}
    </>
  );
}
