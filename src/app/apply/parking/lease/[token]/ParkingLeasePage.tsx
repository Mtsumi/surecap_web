"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import PublicInfoShell from "@/components/PublicInfoShell";
import SignaturePad, { type SignaturePadHandle } from "@/app/apply/SignaturePad";
import {
  ApiError,
  changeParkingVehicle,
  fetchParkingLease,
  signParkingLease,
  type ParkingLease,
} from "@/lib/api";
import { formatClientFetchError } from "@/lib/clientFetchError";
import { t } from "@/lib/i18n";
import { parkingMoney, pt } from "@/lib/parkingText";
import { useSyncedLocale } from "@/lib/useSyncedLocale";
import { EMPTY_VEHICLE, Section, VehicleFields, primaryButton, toVehicle } from "../../fields";

export default function ParkingLeasePage({ token }: { token: string }) {
  const { locale, setLocale } = useSyncedLocale();
  const [lease, setLease] = useState<ParkingLease | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [vehicle, setVehicle] = useState(EMPTY_VEHICLE);
  const [saved, setSaved] = useState(false);
  const firstPad = useRef<SignaturePadHandle | null>(null);
  const secondPad = useRef<SignaturePadHandle | null>(null);

  useEffect(() => {
    fetchParkingLease(token)
      .then(setLease)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) setInvalid(true);
        else setError(formatClientFetchError(e, "fr", t("fr", "error")));
      });
  }, [token]);

  const run = async (action: () => Promise<ParkingLease>) => {
    setBusy(true);
    setError(null);
    try {
      setLease(await action());
      return true;
    } catch (e) {
      setError(formatClientFetchError(e, locale, t(locale, "error")));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const sign = async (event: FormEvent) => {
    event.preventDefault();
    const first = firstPad.current?.toPng() ?? null;
    const second = secondPad.current?.toPng() ?? null;
    if (!first || (lease?.renter2_name && !second)) {
      setError(pt(locale, "mustSign"));
      return;
    }
    if (await run(() => signParkingLease(token, first, second))) window.scrollTo({ top: 0 });
  };

  const saveVehicle = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    if (await run(() => changeParkingVehicle(token, toVehicle(vehicle)))) {
      setVehicle(EMPTY_VEHICLE);
      setSaved(true);
    }
  };

  const title = !lease
    ? pt(locale, "leaseTitle")
    : {
        awaiting_signature: pt(locale, "leaseTitle"),
        awaiting_payment: pt(locale, "payTitle"),
        active: pt(locale, "activeTitle", { spot: String(lease.spot_number ?? "") }),
        refund_due: pt(locale, "refundTitle"),
      }[lease.status];

  const alert = error ? (
    <p role="alert" className="mt-4 text-sm text-[#7f1d1d]">
      {error}
    </p>
  ) : null;

  const pad = (name: string, ref: typeof firstPad) => (
    <div key={name}>
      <div className="mb-1 flex items-center justify-between text-sm font-medium">
        <span>
          {pt(locale, "sign")}: {name}
        </span>
        <button
          type="button"
          onClick={() => ref.current?.clear()}
          className="min-h-11 px-2 text-[#3d5a45] underline"
        >
          {pt(locale, "clear")}
        </button>
      </div>
      <SignaturePad padRef={ref} disabled={busy} />
    </div>
  );

  return (
    <PublicInfoShell
      locale={locale}
      onLocaleChange={setLocale}
      title={title}
      intro={lease?.lot_address ?? ""}
      relatedHref="/listings"
      relatedLabel={pt(locale, "back")}
    >
      {invalid ? <p>{pt(locale, "invalidLink")}</p> : null}
      {!lease && !invalid ? (alert ?? <p>{pt(locale, "loading")}</p>) : null}

      {lease?.status === "awaiting_signature" ? (
        <>
          <dl className="space-y-2 text-sm">
            {[
              [pt(locale, "landlord"), lease.landlord_name],
              [
                pt(locale, "renter"),
                [lease.renter_name, lease.renter2_name].filter(Boolean).join(", "),
              ],
              [
                pt(locale, "vehicle"),
                `${lease.vehicle_year} ${lease.vehicle_make} ${lease.vehicle_model}, ${lease.vehicle_color}, ${lease.licence_plate}`,
              ],
              [pt(locale, "rent"), parkingMoney(lease.monthly_rent, locale)],
              [
                pt(locale, "lease"),
                pt(locale, "dates", {
                  start: lease.start_date ?? "",
                  end: lease.end_date ?? "",
                }),
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="font-medium text-[#78716c]">{label}</dt>
                <dd className="text-[#292524]">{value}</dd>
              </div>
            ))}
          </dl>
          <Section title="Conditions">
            {locale === "en" ? <p className="text-sm">{pt(locale, "englishNote")}</p> : null}
            <ul className="list-disc space-y-3 pl-5 text-sm">
              {lease.rules.map((rule) => (
                <li key={rule.key}>
                  <span lang="fr">{rule.fr}</span>
                  {locale === "en" ? (
                    <span className="mt-1 block text-[#78716c]">{rule.en}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </Section>
          {lease.signing_method === "docuseal" ? (
            <div
              role="status"
              className="mt-8 rounded border border-[#e7e0d5] bg-[#faf8f4] px-4 py-4"
            >
              <p className="text-sm font-semibold text-[#292524]">{pt(locale, "docusealTitle")}</p>
              <p className="mt-2 text-sm leading-relaxed text-[#44403c]">
                {pt(locale, "docusealBody")}
              </p>
            </div>
          ) : (
            <form onSubmit={sign}>
              <Section title={pt(locale, "sign")}>
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    required
                    className="mt-1 h-5 w-5 shrink-0"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                  />
                  {pt(locale, "agree")}
                </label>
                {pad(lease.renter_name, firstPad)}
                {lease.renter2_name ? pad(lease.renter2_name, secondPad) : null}
              </Section>
              {alert}
              <button type="submit" disabled={busy} className={`mt-6 ${primaryButton}`}>
                {pt(locale, busy ? "sending" : "signButton")}
              </button>
            </form>
          )}
        </>
      ) : null}

      {lease?.status === "awaiting_payment" ? (
        <p className="break-words">
          {pt(locale, "payBody", {
            rent: parkingMoney(lease.monthly_rent, locale),
            payTo: lease.payment_email,
            email: lease.renter_email,
          })}
        </p>
      ) : null}

      {lease?.status === "refund_due" ? <p>{pt(locale, "refundBody")}</p> : null}

      {lease?.status === "active" ? (
        <form onSubmit={saveVehicle}>
          <p>
            {[lease.vehicle_year, lease.vehicle_make, lease.vehicle_model, lease.licence_plate]
              .filter(Boolean)
              .join(" ")}
          </p>
          <Section title={pt(locale, "changeVehicle")}>
            <VehicleFields locale={locale} value={vehicle} onChange={setVehicle} />
          </Section>
          {alert}
          {saved ? (
            <p role="status" className="mt-4 text-sm text-[#3d5a45]">
              {pt(locale, "saved")}
            </p>
          ) : null}
          <button type="submit" disabled={busy} className={`mt-6 ${primaryButton}`}>
            {pt(locale, busy ? "sending" : "save")}
          </button>
        </form>
      ) : null}
    </PublicInfoShell>
  );
}
