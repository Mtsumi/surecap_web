"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import PublicInfoShell from "@/components/PublicInfoShell";
import { applyForParking, fetchParking, type ParkingLot } from "@/lib/api";
import { formatClientFetchError } from "@/lib/clientFetchError";
import { compressImageForUpload } from "@/lib/compressImage";
import { t } from "@/lib/i18n";
import { listingPhotoUrl } from "@/lib/listingDisplay";
import { parkingMoney, parkingRent, pt } from "@/lib/parkingText";
import { useSyncedLocale } from "@/lib/useSyncedLocale";
import PhoneField from "../PhoneField";
import {
  EMPTY_VEHICLE,
  Field,
  Section,
  VehicleFields,
  inputClass,
  primaryButton,
  toVehicle,
} from "./fields";

const EMPTY_RENTER = { name: "", email: "", phone: "" };

function localToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());
}

export default function ParkingApplyForm() {
  const lotParam = Number(useSearchParams().get("lot"));
  const { locale, setLocale } = useSyncedLocale();
  const [lot, setLot] = useState<ParkingLot | null>(null);
  const [loading, setLoading] = useState(true);
  const [renter, setRenter] = useState(EMPTY_RENTER);
  const [second, setSecond] = useState<typeof EMPTY_RENTER | null>(null);
  const [mailing, setMailing] = useState("");
  const [vehicle, setVehicle] = useState(EMPTY_VEHICLE);
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [startDate, setStartDate] = useState("");
  const [months, setMonths] = useState(12);
  const [accepted, setAccepted] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    fetchParking()
      .then((lots) => setLot(lots.find((item) => item.id === lotParam) ?? lots[0] ?? null))
      .catch((e) => setError(formatClientFetchError(e, "fr", t("fr", "error"))))
      .finally(() => setLoading(false));
  }, [lotParam]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!lot) return;
    if (
      !front ||
      !back ||
      !renter.phone ||
      (second && !second.phone) ||
      accepted.length !== lot.rules.length
    ) {
      setError(pt(locale, "missing"));
      return;
    }
    setSending(true);
    setError(null);
    try {
      const [frontImage, backImage] = [
        await compressImageForUpload(front),
        await compressImageForUpload(back),
      ];
      const result = await applyForParking(
        lot.id,
        {
          ...toVehicle(vehicle),
          language: locale,
          renter_name: renter.name,
          renter_email: renter.email,
          renter_phone: renter.phone,
          renter2_name: second?.name ?? null,
          renter2_email: second?.email ?? null,
          renter2_phone: second?.phone ?? null,
          mailing_address: mailing,
          start_date: startDate,
          months,
          accepted_rules: accepted,
        },
        frontImage,
        backImage
      );
      setSentTo(result.email);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(formatClientFetchError(e, locale, t(locale, "error")));
    } finally {
      setSending(false);
    }
  };

  const renterFields = (
    value: typeof EMPTY_RENTER,
    onChange: (next: typeof EMPTY_RENTER) => void,
    hint?: string
  ) => (
    <>
      <Field
        label={pt(locale, "name")}
        required
        minLength={2}
        maxLength={200}
        value={value.name}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
      />
      <Field
        label={pt(locale, "email")}
        hint={hint}
        required
        type="email"
        value={value.email}
        onChange={(e) => onChange({ ...value, email: e.target.value })}
      />
      <div className="text-sm font-medium text-[#44403c]">
        {pt(locale, "phone")}
        <div className="mt-1">
          <PhoneField
            locale={locale}
            value={value.phone}
            onChange={(phone) => onChange({ ...value, phone })}
            required
          />
        </div>
      </div>
    </>
  );

  return (
    <PublicInfoShell
      locale={locale}
      onLocaleChange={setLocale}
      title={sentTo ? pt(locale, "sentTitle") : pt(locale, "title")}
      intro={lot?.address ?? ""}
      relatedHref="/listings"
      relatedLabel={pt(locale, "back")}
    >
      {loading ? (
        <p>{pt(locale, "loading")}</p>
      ) : sentTo ? (
        <p>{pt(locale, "sentBody", { email: sentTo })}</p>
      ) : !lot ? (
        <p>{error ?? pt(locale, "none")}</p>
      ) : (
        <form onSubmit={submit}>
          {lot.photos.length > 0 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={listingPhotoUrl(lot.photos[0])}
              alt={`${pt(locale, "parking")}, ${lot.name}`}
              className="mb-8 aspect-[4/3] w-full rounded-lg object-cover"
            />
          ) : null}

          <Section title={pt(locale, "lease")}>
            <Field
              label={pt(locale, "start")}
              required
              type="date"
              min={localToday()}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <label className="block text-sm font-medium text-[#44403c]">
              {pt(locale, "duration")}
              <select
                value={months}
                onChange={(e) => setMonths(Number(e.target.value))}
                className={inputClass}
              >
                {Array.from({ length: 12 }, (_, i) => 12 - i).map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 && locale === "en" ? "month" : pt(locale, "month")}
                  </option>
                ))}
              </select>
            </label>
            <p className="font-medium text-[#292524]">
              {pt(locale, "rent")}: {parkingMoney(parkingRent(lot, months), locale)}
            </p>
          </Section>

          <Section title={pt(locale, "renter")}>
            {renterFields(renter, setRenter, pt(locale, "emailHint"))}
            <Field
              label={pt(locale, "mailing")}
              required
              minLength={5}
              maxLength={500}
              value={mailing}
              onChange={(e) => setMailing(e.target.value)}
            />
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={second !== null}
                onChange={(e) => setSecond(e.target.checked ? EMPTY_RENTER : null)}
              />
              {pt(locale, "addSecond")}
            </label>
          </Section>

          {second ? (
            <Section title={pt(locale, "second")}>{renterFields(second, setSecond)}</Section>
          ) : null}

          <Section title={pt(locale, "vehicle")}>
            <VehicleFields locale={locale} value={vehicle} onChange={setVehicle} />
          </Section>

          <Section title={pt(locale, "licence")}>
            <p className="text-sm text-[#78716c]">{pt(locale, "licenceHint")}</p>
            {(
              [
                ["front", setFront],
                ["backSide", setBack],
              ] as const
            ).map(([key, set]) => (
              <Field
                key={key}
                label={pt(locale, key)}
                required
                type="file"
                accept="image/*,.heic,.heif"
                onChange={(e) => set(e.target.files?.[0] ?? null)}
              />
            ))}
          </Section>

          <Section title={pt(locale, "rules")}>
            <p className="text-sm text-[#78716c]">{pt(locale, "rulesHint")}</p>
            {lot.rules.map((rule) => (
              <label key={rule.key} className="flex items-start gap-3 text-sm leading-relaxed">
                <input
                  type="checkbox"
                  required
                  className="mt-0.5 h-5 w-5 shrink-0"
                  checked={accepted.includes(rule.key)}
                  onChange={(e) =>
                    setAccepted((current) =>
                      e.target.checked
                        ? [...current, rule.key]
                        : current.filter((key) => key !== rule.key)
                    )
                  }
                />
                <span>{rule[locale]}</span>
              </label>
            ))}
          </Section>

          {error ? (
            <p role="alert" className="mt-6 text-sm text-[#7f1d1d]">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={sending} className={`mt-6 ${primaryButton}`}>
            {pt(locale, sending ? "sending" : "submit")}
          </button>
        </form>
      )}
    </PublicInfoShell>
  );
}
