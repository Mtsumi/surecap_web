"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useAdminLocaleContext } from "../AdminLocaleContext";
import {
  addExistingParkingRenter,
  deleteParkingPhoto,
  getParkingFileUrl,
  listParkingAdmin,
  parkingRentalAction,
  releaseParkingSpot,
  resolveParkingPayment,
  sendParkingSnowNotice,
  updateParkingLot,
  updateParkingRental,
  uploadParkingPhoto,
  type ParkingLotAdmin,
  type ParkingRentalAdmin,
} from "@/lib/adminApi";
import { formatAdminFetchError } from "@/lib/adminFetchError";
import { adminUi } from "@/lib/adminUi";
import { compressImageForUpload } from "@/lib/compressImage";
import { listingPhotoUrl } from "@/lib/listingDisplay";
import { parkingMoney } from "@/lib/parkingText";

const FR = {
  title: "Stationnement",
  subtitle: "Photos, places, locataires et paiements.",
  loading: "Chargement…",
  none: "Aucun stationnement pour vos immeubles.",
  error: "Une erreur est survenue.",
  photos: "Photos du stationnement",
  photosHint: "La première photo est affichée aux personnes qui font une demande.",
  addPhoto: "Ajouter des photos",
  remove: "Supprimer",
  removeAsk: "Supprimer cette photo ?",
  spots: "Places",
  free: "Libre",
  rented: "Louée",
  pending: "En attente",
  outside: "Louée (hors application)",
  outsideShort: "Hors app",
  release: "Libérer",
  releaseAsk: "Cette place est-elle libre ? Elle sera remise en location.",
  addRenter: "Ajouter le locataire",
  addRenterHint: "Pour que ce locataire reçoive les avis de déneigement.",
  name: "Nom",
  email: "Courriel",
  phone: "Téléphone",
  plate: "Plaque",
  rent: "Loyer mensuel",
  language: "Langue",
  save: "Enregistrer",
  cancel: "Annuler",
  prices: "Prix",
  fullYear: "Bail d’un an",
  shortTerm: "Moins d’un an",
  snow: "Déneigement",
  snowHint: "Envoie un courriel à tous les locataires de stationnement pour déplacer leur véhicule.",
  snowSend: "Envoyer l’avis de déneigement",
  snowAsk: "Envoyer l’avis de déneigement à tous les locataires de stationnement ?",
  snowLast: "Dernier avis",
  checks: "Paiements à vérifier",
  checked: "Vérifié",
  unknown: "inconnu",
  rentals: "Demandes et locataires",
  noRentals: "Aucune demande pour le moment.",
  awaiting_signature: "En attente de signature",
  awaiting_payment: "En attente du paiement",
  active: "Actif",
  refund_due: "À rembourser",
  ended: "Terminé",
  cancelled: "Annulé",
  refunded: "Remboursé",
  licence_front: "Permis (recto)",
  licence_back: "Permis (verso)",
  leaseFile: "Bail signé",
  permitGiven: "Vignette remise",
  permitReturned: "Vignette rendue",
  resend: "Renvoyer le bail",
  confirmPayment: "Confirmer le paiement",
  confirmAsk: "Avez-vous vu ce paiement dans le compte ? Une place sera attribuée.",
  end: "Terminer le bail",
  endAsk: "Terminer ce bail ? La place sera remise en location.",
  cancelRental: "Annuler la demande",
  cancelAsk: "Annuler cette demande ?",
  refundDone: "Remboursement fait",
  refundAsk: "Le remboursement a-t-il déjà été envoyé par Interac ?",
  changeRent: "Changer le loyer",
  newRent: "Nouveau loyer mensuel ($)",
};

const EN: typeof FR = {
  title: "Parking",
  subtitle: "Photos, spots, renters and payments.",
  loading: "Loading…",
  none: "No parking for your buildings.",
  error: "Something went wrong.",
  photos: "Parking lot photos",
  photosHint: "The first photo is shown to people who apply.",
  addPhoto: "Add photos",
  remove: "Delete",
  removeAsk: "Delete this photo?",
  spots: "Spots",
  free: "Free",
  rented: "Rented",
  pending: "Pending",
  outside: "Rented (outside the app)",
  outsideShort: "Outside",
  release: "Release",
  releaseAsk: "Is this spot free? It will be listed for rent again.",
  addRenter: "Add the renter",
  addRenterHint: "So this renter receives snow notices.",
  name: "Name",
  email: "Email",
  phone: "Phone",
  plate: "Plate",
  rent: "Monthly rent",
  language: "Language",
  save: "Save",
  cancel: "Cancel",
  prices: "Prices",
  fullYear: "One-year lease",
  shortTerm: "Under one year",
  snow: "Snow removal",
  snowHint: "Emails every parking renter to move their vehicle.",
  snowSend: "Send snow notice",
  snowAsk: "Send the snow notice to every parking renter?",
  snowLast: "Last notice",
  checks: "Payments to check",
  checked: "Checked",
  unknown: "unknown",
  rentals: "Applications and renters",
  noRentals: "No application yet.",
  awaiting_signature: "Waiting for signature",
  awaiting_payment: "Waiting for payment",
  active: "Active",
  refund_due: "Refund to send",
  ended: "Ended",
  cancelled: "Cancelled",
  refunded: "Refunded",
  licence_front: "Licence (front)",
  licence_back: "Licence (back)",
  leaseFile: "Signed lease",
  permitGiven: "Permit given",
  permitReturned: "Permit returned",
  resend: "Resend lease",
  confirmPayment: "Confirm payment",
  confirmAsk: "Have you seen this payment in the account? A spot will be assigned.",
  end: "End lease",
  endAsk: "End this lease? The spot will be listed for rent again.",
  cancelRental: "Cancel application",
  cancelAsk: "Cancel this application?",
  refundDone: "Refund sent",
  refundAsk: "Has the refund already been sent by Interac?",
  changeRent: "Change rent",
  newRent: "New monthly rent ($)",
};

type Run = (action: () => Promise<unknown>) => Promise<boolean>;
type Text = typeof FR;

export default function ParkingAdminPage() {
  const { locale } = useAdminLocaleContext();
  const x = locale === "fr" ? FR : EN;
  const [lots, setLots] = useState<ParkingLotAdmin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listParkingAdmin()
      .then(setLots)
      .catch((e) => setError(formatAdminFetchError(e, "fr", FR.error)));
  }, []);

  /** Run one change, then reload so spots, renters and payments stay in step. */
  const run: Run = async (action) => {
    setBusy(true);
    setError(null);
    let done = true;
    try {
      await action();
    } catch (e) {
      done = false;
      setError(formatAdminFetchError(e, locale, x.error));
    }
    try {
      setLots(await listParkingAdmin());
    } catch {
      // Keep what is on screen.
    }
    setBusy(false);
    return done;
  };

  return (
    <div>
      <h1 className={adminUi.pageTitle}>{x.title}</h1>
      <p className={adminUi.pageSubtitle}>{x.subtitle}</p>
      {error ? (
        <p role="alert" className={`${adminUi.alertError} mt-4`}>
          {error}
        </p>
      ) : null}
      {lots === null && !error ? <p className="mt-6">{x.loading}</p> : null}
      {lots?.length === 0 ? <p className={`${adminUi.empty} mt-6`}>{x.none}</p> : null}
      <fieldset disabled={busy} className="min-w-0">
        {lots?.map((lot) => (
          <Lot key={lot.id} lot={lot} x={x} locale={locale} run={run} />
        ))}
      </fieldset>
    </div>
  );
}

function Lot({
  lot,
  x,
  locale,
  run,
}: {
  lot: ParkingLotAdmin;
  x: Text;
  locale: "fr" | "en";
  run: Run;
}) {
  const [renterSpot, setRenterSpot] = useState<number | null>(null);
  const [openSpot, setOpenSpot] = useState<number | null>(null);

  const savePrices = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(() =>
      updateParkingLot(lot.id, {
        rent_full_year: Number(data.get("full")),
        rent_short_term: Number(data.get("short")),
      })
    );
  };

  const saveRenter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (renterSpot === null) return;
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const added = await run(() =>
      addExistingParkingRenter(lot.id, {
        spot_number: renterSpot,
        renter_name: text("name"),
        renter_email: text("email"),
        renter_phone: text("phone"),
        licence_plate: text("plate") || null,
        monthly_rent: Number(text("rent")),
        language: text("language") === "en" ? "en" : "fr",
      })
    );
    if (added) {
      setRenterSpot(null);
      setOpenSpot(null);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      <h2 className="text-lg font-semibold">{lot.name}</h2>

      <section className={adminUi.cardPad}>
        <h3 className={adminUi.sectionTitle}>{x.photos}</h3>
        <p className="mt-1 text-sm text-[var(--ml-steel)]">{x.photosHint}</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {lot.photos.map((photo) => (
            <div key={photo.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={listingPhotoUrl(photo.url)}
                alt={lot.name}
                className="aspect-[4/3] w-full rounded object-cover"
              />
              <button
                type="button"
                className={`${adminUi.btnGhost} mt-1`}
                onClick={() =>
                  window.confirm(x.removeAsk) &&
                  void run(() => deleteParkingPhoto(lot.id, photo.id))
                }
              >
                {x.remove}
              </button>
            </div>
          ))}
        </div>
        <label className={`${adminUi.btnPrimary} mt-3 inline-flex cursor-pointer`}>
          {x.addPhoto}
          <input
            type="file"
            multiple
            accept="image/*,.heic,.heif"
            className="sr-only"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (files.length === 0) return;
              void run(async () => {
                for (const file of files) {
                  await uploadParkingPhoto(lot.id, await compressImageForUpload(file));
                }
              });
            }}
          />
        </label>
      </section>

      {lot.payments_to_check.length > 0 ? (
        <section className={adminUi.cardPad}>
          <h3 className={adminUi.sectionTitle}>{x.checks}</h3>
          <ul className="mt-3 space-y-3 text-sm">
            {lot.payments_to_check.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 break-words">
                  {payment.amount === null ? x.unknown : parkingMoney(payment.amount, locale)} ·{" "}
                  {payment.sender_name ?? x.unknown} · {payment.sender_email ?? x.unknown} ·{" "}
                  {payment.received_at.slice(0, 10)}
                </span>
                <button
                  type="button"
                  className={adminUi.btnSecondary}
                  onClick={() => void run(() => resolveParkingPayment(payment.id))}
                >
                  {x.checked}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={adminUi.cardPad}>
        <h3 className={adminUi.sectionTitle}>{x.rentals}</h3>
        {lot.rentals.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--ml-steel)]">{x.noRentals}</p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--ml-line)]">
            {lot.rentals.map((rental) => (
              <Rental
                key={rental.id}
                rental={rental}
                canManageMoney={lot.can_manage_money}
                x={x}
                locale={locale}
                run={run}
              />
            ))}
          </ul>
        )}
      </section>

      <section className={adminUi.cardPad}>
        <h3 className={adminUi.sectionTitle}>{x.spots}</h3>
        <ul className="mt-3 grid grid-cols-2 gap-1.5 min-[420px]:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {lot.spots.map((spot) => (
            <SpotTile
              key={spot.number}
              spot={spot}
              lot={lot}
              x={x}
              open={openSpot === spot.number}
              selected={renterSpot === spot.number}
              onToggle={() =>
                setOpenSpot((current) => (current === spot.number ? null : spot.number))
              }
              onAddRenter={() => setRenterSpot(spot.number)}
              onRelease={() =>
                window.confirm(`P${spot.number}. ${x.releaseAsk}`) &&
                void run(() => releaseParkingSpot(lot.id, spot.number))
              }
            />
          ))}
        </ul>
        {renterSpot !== null ? (
          <form
            key={renterSpot}
            onSubmit={saveRenter}
            className="mt-4 grid grid-cols-1 gap-3 border-t border-[var(--ml-line)] pt-4 sm:grid-cols-2"
          >
            <p className="text-sm sm:col-span-2">
              <strong>P{renterSpot}</strong> · {x.addRenterHint}
            </p>
            {(
              [
                ["name", x.name, "text", true],
                ["email", x.email, "email", true],
                ["phone", x.phone, "tel", true],
                ["plate", x.plate, "text", false],
              ] as const
            ).map(([name, label, type, required]) => (
              <label key={name} className={adminUi.fieldLabel}>
                {label}
                <input name={name} type={type} required={required} className={adminUi.input} />
              </label>
            ))}
            <label className={adminUi.fieldLabel}>
              {x.rent}
              <input
                name="rent"
                type="number"
                min="1"
                step="0.01"
                required
                defaultValue={lot.rent_full_year}
                className={adminUi.input}
              />
            </label>
            <label className={adminUi.fieldLabel}>
              {x.language}
              <select name="language" className={adminUi.input}>
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" className={adminUi.btnPrimary}>
                {x.save}
              </button>
              <button
                type="button"
                className={adminUi.btnGhost}
                onClick={() => setRenterSpot(null)}
              >
                {x.cancel}
              </button>
            </div>
          </form>
        ) : null}
      </section>

      <section className={adminUi.cardPad}>
        <h3 className={adminUi.sectionTitle}>{x.snow}</h3>
        <p className="mt-1 text-sm text-[var(--ml-steel)]">{x.snowHint}</p>
        {lot.last_snow_notice_at ? (
          <p className="mt-1 text-sm">
            {x.snowLast}: {lot.last_snow_notice_at.slice(0, 10)}
          </p>
        ) : null}
        <button
          type="button"
          className={`${adminUi.btnSecondary} mt-3`}
          onClick={() =>
            window.confirm(x.snowAsk) && void run(() => sendParkingSnowNotice(lot.id))
          }
        >
          {x.snowSend}
        </button>
      </section>

      {lot.can_manage_money ? (
        <form onSubmit={savePrices} className={adminUi.cardPad}>
          <h3 className={adminUi.sectionTitle}>{x.prices}</h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
            {(
              [
                ["full", x.fullYear, lot.rent_full_year],
                ["short", x.shortTerm, lot.rent_short_term],
              ] as const
            ).map(([name, label, value]) => (
              <label key={name} className={adminUi.fieldLabel}>
                {label}
                <input
                  name={name}
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  defaultValue={value}
                  className={adminUi.input}
                />
              </label>
            ))}
            <button type="submit" className={adminUi.btnSecondary}>
              {x.save}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

type Spot = ParkingLotAdmin["spots"][number];
type SpotTone = "free" | "rented" | "pending" | "outside";

function spotTone(spot: Spot, rentals: ParkingRentalAdmin[]): SpotTone {
  if (spot.state === "free") return "free";
  if (spot.state === "rented_outside_app") return "outside";
  const pending = rentals.some(
    (rental) =>
      rental.spot_number === spot.number &&
      (rental.status === "awaiting_signature" || rental.status === "awaiting_payment")
  );
  return pending ? "pending" : "rented";
}

function spotPillClass(tone: SpotTone) {
  if (tone === "free") return "admin-status admin-status-accepted";
  if (tone === "pending") return "admin-status admin-status-collecting";
  if (tone === "outside") return "admin-status admin-status-collecting";
  return "admin-status admin-status-submitted";
}

function SpotTile({
  spot,
  lot,
  x,
  open,
  selected,
  onToggle,
  onAddRenter,
  onRelease,
}: {
  spot: Spot;
  lot: ParkingLotAdmin;
  x: Text;
  open: boolean;
  selected: boolean;
  onToggle: () => void;
  onAddRenter: () => void;
  onRelease: () => void;
}) {
  const tone = spotTone(spot, lot.rentals);
  const outside = tone === "outside";
  const pill =
    tone === "free"
      ? x.free
      : tone === "pending"
        ? x.pending
        : tone === "outside"
          ? x.outsideShort
          : x.rented;
  const detail = tone === "rented" || tone === "pending" ? spot.renter_name : null;

  return (
    <li
      className={`min-w-0 rounded-lg border px-2 py-2 ${
        selected
          ? "border-[var(--ml-ink)] bg-[var(--ml-card)]"
          : tone === "free"
            ? "border-[var(--ml-line)] bg-[var(--ml-paper)]"
            : "border-[var(--ml-line)] bg-[var(--ml-card)]"
      }`}
    >
      {outside ? (
        <button
          type="button"
          className="flex w-full min-w-0 flex-col items-start gap-1 text-left"
          aria-expanded={open}
          title={x.outside}
          onClick={onToggle}
        >
          <span className="admin-display text-sm font-bold tracking-tight">P{spot.number}</span>
          <span className={`${spotPillClass(tone)} max-w-full truncate px-1.5 py-0 text-[10px]`}>
            {pill}
          </span>
        </button>
      ) : (
        <div className="flex min-w-0 flex-col items-start gap-1">
          <span className="admin-display text-sm font-bold tracking-tight">P{spot.number}</span>
          <span className={`${spotPillClass(tone)} max-w-full truncate px-1.5 py-0 text-[10px]`}>
            {pill}
          </span>
          {detail ? (
            <span className="w-full truncate text-[11px] text-[var(--ml-steel)]" title={detail}>
              {detail}
            </span>
          ) : null}
        </div>
      )}
      {outside && open ? (
        <div className="mt-2 flex flex-col items-start gap-1 border-t border-[var(--ml-line)] pt-2">
          {lot.can_manage_money ? (
            <button
              type="button"
              className={`${adminUi.btnSecondary} w-full px-2 py-1 text-xs`}
              onClick={onAddRenter}
            >
              {x.addRenter}
            </button>
          ) : null}
          <button type="button" className={`${adminUi.link} text-xs`} onClick={onRelease}>
            {x.release}
          </button>
        </div>
      ) : null}
    </li>
  );
}

function Rental({
  rental,
  canManageMoney,
  x,
  locale,
  run,
}: {
  rental: ParkingRentalAdmin;
  canManageMoney: boolean;
  x: Text;
  locale: "fr" | "en";
  run: Run;
}) {
  const ask = (question: string, action: () => Promise<unknown>) => () => {
    if (window.confirm(`${rental.renter_name}. ${question}`)) void run(action);
  };
  const close = () => parkingRentalAction(rental.id, "close");
  const changeRent = () => {
    const answer = window.prompt(x.newRent, String(rental.monthly_rent));
    const rent = Number((answer ?? "").replace(",", "."));
    if (rent > 0) void run(() => updateParkingRental(rental.id, { monthly_rent: rent }));
  };
  const openFile = (kind: string) => {
    // Opened before the request so phones do not block it as a pop-up.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    void run(async () => {
      try {
        const { url } = await getParkingFileUrl(rental.id, kind);
        if (tab) tab.location.href = url;
      } catch (e) {
        tab?.close();
        throw e;
      }
    });
  };
  const fileLabels: Record<string, string> = {
    licence_front: x.licence_front,
    licence_back: x.licence_back,
    lease: x.leaseFile,
  };

  return (
    <li className="py-4 text-sm first:pt-0 last:pb-0">
      <p className="font-semibold">
        {rental.spot_number ? `P${rental.spot_number} · ` : ""}
        {[rental.renter_name, rental.renter2_name].filter(Boolean).join(", ")}
        <span className="admin-status admin-status-submitted ml-2">{x[rental.status]}</span>
      </p>
      <p className="mt-1 break-words text-[var(--ml-steel)]">
        {rental.renter_email} · {rental.renter_phone}
        {rental.renter2_email ? ` · ${rental.renter2_email} · ${rental.renter2_phone}` : ""}
      </p>
      <p className="mt-1">
        {[
          [
            rental.vehicle_year,
            rental.vehicle_make,
            rental.vehicle_model,
            rental.vehicle_color,
            rental.licence_plate,
          ]
            .filter(Boolean)
            .join(" "),
          parkingMoney(rental.monthly_rent, locale),
          rental.start_date ? `${rental.start_date} – ${rental.end_date ?? ""}` : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {rental.status === "active" ? (
        <div className="mt-2 flex flex-wrap gap-4">
          {(
            [
              ["permit_given", x.permitGiven, rental.permit_given_at],
              ["permit_returned", x.permitReturned, rental.permit_returned_at],
            ] as const
          ).map(([key, label, value]) => (
            <label key={key} className="flex min-h-10 items-center gap-2">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={value !== null}
                onChange={(e) => {
                  const checked = e.target.checked;
                  void run(() => updateParkingRental(rental.id, { [key]: checked }));
                }}
              />
              {label}
            </label>
          ))}
        </div>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        {rental.files.map((kind) => (
          <button
            key={kind}
            type="button"
            className={adminUi.btnGhost}
            onClick={() => openFile(kind)}
          >
            {fileLabels[kind] ?? kind}
          </button>
        ))}
        {rental.status === "awaiting_signature" ? (
          <>
            <button
              type="button"
              className={adminUi.btnSecondary}
              onClick={() => void run(() => parkingRentalAction(rental.id, "resend-lease"))}
            >
              {x.resend}
            </button>
            {canManageMoney ? (
              <button type="button" className={adminUi.btnSecondary} onClick={changeRent}>
                {x.changeRent}
              </button>
            ) : null}
          </>
        ) : null}
        {rental.status === "awaiting_payment" && canManageMoney ? (
          <button
            type="button"
            className={adminUi.btnPrimary}
            onClick={ask(x.confirmAsk, () => parkingRentalAction(rental.id, "confirm-payment"))}
          >
            {x.confirmPayment}
          </button>
        ) : null}
        {rental.status === "refund_due" && canManageMoney ? (
          <button type="button" className={adminUi.btnPrimary} onClick={ask(x.refundAsk, close)}>
            {x.refundDone}
          </button>
        ) : null}
        {rental.status === "active" ? (
          <button type="button" className={adminUi.btnDanger} onClick={ask(x.endAsk, close)}>
            {x.end}
          </button>
        ) : null}
        {rental.status === "awaiting_signature" || rental.status === "awaiting_payment" ? (
          <button type="button" className={adminUi.btnGhost} onClick={ask(x.cancelAsk, close)}>
            {x.cancelRental}
          </button>
        ) : null}
      </div>
    </li>
  );
}
