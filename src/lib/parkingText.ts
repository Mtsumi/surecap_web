import type { Locale } from "./i18n";

const fr = {
  parking: "Stationnement",
  spotsLeft: "places disponibles",
  oneSpotLeft: "Dernière place disponible",
  perMonth: "par mois",
  fullYear: "bail d’un an",
  shorter: "bail de moins d’un an",
  apply: "Demander une place",
  contactUs: "Contactez-nous",
  noPhoto: "Photo à venir",
  title: "Demande de stationnement",
  none: "Aucune place de stationnement n’est disponible pour le moment.",
  back: "Retour aux logements",
  renter: "Locataire",
  name: "Nom complet",
  email: "Courriel",
  emailHint: "Vos paiements Interac doivent être envoyés à partir de cette adresse.",
  phone: "Téléphone",
  mailing: "Adresse de correspondance",
  addSecond: "Ajouter un deuxième locataire",
  second: "Deuxième locataire",
  vehicle: "Véhicule",
  make: "Marque",
  model: "Modèle",
  year: "Année",
  color: "Couleur",
  plate: "Plaque d’immatriculation",
  licence: "Permis de conduire",
  licenceHint: "Une photo claire du recto et du verso. Aucune autre pièce n’est demandée.",
  front: "Recto",
  backSide: "Verso",
  lease: "Bail",
  start: "Date de début",
  duration: "Durée",
  month: "mois",
  rent: "Loyer mensuel",
  rules: "Règlements",
  rulesHint: "Cochez chaque règlement pour confirmer que vous l’acceptez.",
  submit: "Envoyer la demande",
  sending: "Envoi…",
  missing: "Remplissez tous les champs, ajoutez les deux photos et cochez chaque règlement.",
  sentTitle: "Demande reçue",
  sentBody:
    "Nous avons envoyé votre bail à {email}. Vous recevrez aussi un courriel DocuSeal pour le signer. Votre place est réservée lorsque le premier paiement est reçu.",
  leaseTitle: "Bail de stationnement extérieur",
  landlord: "Locateur",
  dates: "Du {start} au {end}",
  conditions: "Conditions",
  englishNote: "",
  sign: "Signature",
  clear: "Effacer",
  signButton: "Signer le bail",
  agree: "J’ai lu ce bail et j’en accepte toutes les conditions.",
  mustSign: "Veuillez signer dans chaque case.",
  docusealTitle: "Signature par courriel",
  docusealBody:
    "Vérifiez vos courriels : vous avez reçu un lien DocuSeal pour signer votre bail. Chaque locataire reçoit son propre lien.",
  payTitle: "Bail signé. Envoyez votre premier paiement.",
  payBody:
    "Envoyez {rent} par virement Interac à {payTo}, à partir de {email}. Votre numéro de place vous sera envoyé par courriel dès la réception du paiement.",
  activeTitle: "Votre place est la P{spot}",
  refundTitle: "Plus de place disponible",
  refundBody: "La dernière place a été attribuée avant votre paiement. Il vous sera remboursé.",
  changeVehicle: "Changement de véhicule ou de plaque",
  save: "Enregistrer",
  saved: "Véhicule mis à jour.",
  invalidLink: "Ce lien n’est plus valide. Utilisez le lien du courriel le plus récent.",
  loading: "Chargement…",
};

const en: typeof fr = {
  parking: "Parking",
  spotsLeft: "spots available",
  oneSpotLeft: "Last spot available",
  perMonth: "per month",
  fullYear: "one-year lease",
  shorter: "lease under one year",
  apply: "Apply for a spot",
  contactUs: "Contact us",
  noPhoto: "Photo coming soon",
  title: "Parking application",
  none: "No parking spot is available at the moment.",
  back: "Back to listings",
  renter: "Renter",
  name: "Full name",
  email: "Email",
  emailHint: "Your Interac payments must be sent from this address.",
  phone: "Phone",
  mailing: "Mailing address",
  addSecond: "Add a second renter",
  second: "Second renter",
  vehicle: "Vehicle",
  make: "Make",
  model: "Model",
  year: "Year",
  color: "Colour",
  plate: "Licence plate",
  licence: "Driver’s licence",
  licenceHint: "A clear photo of the front and back. No other document is needed.",
  front: "Front",
  backSide: "Back",
  lease: "Lease",
  start: "Start date",
  duration: "Length",
  month: "months",
  rent: "Monthly rent",
  rules: "Rules",
  rulesHint: "Check each rule to confirm that you accept it.",
  submit: "Send application",
  sending: "Sending…",
  missing: "Fill in every field, add both photos and check each rule.",
  sentTitle: "Application received",
  sentBody:
    "We sent your lease to {email}. You will also get a DocuSeal email to sign it. Your spot is reserved once your first payment is received.",
  leaseTitle: "Outdoor parking lease",
  landlord: "Landlord",
  dates: "{start} to {end}",
  conditions: "Conditions",
  englishNote:
    "You are signing the French lease. The English text is a translation for reference; the French version prevails.",
  sign: "Signature",
  clear: "Clear",
  signButton: "Sign the lease",
  agree: "I have read this lease and accept all its conditions.",
  mustSign: "Please sign in each box.",
  docusealTitle: "Sign by email",
  docusealBody:
    "Check your email: you received a DocuSeal link to sign your lease. Each renter gets their own link.",
  payTitle: "Lease signed. Send your first payment.",
  payBody:
    "Send {rent} by Interac e-Transfer to {payTo}, from {email}. Your spot number will be emailed to you once the payment is received.",
  activeTitle: "Your spot is P{spot}",
  refundTitle: "No spot left",
  refundBody: "The last spot was taken before your payment arrived. You will be refunded.",
  changeVehicle: "Change of vehicle or licence plate",
  save: "Save",
  saved: "Vehicle updated.",
  invalidLink: "This link is no longer valid. Use the link in your most recent email.",
  loading: "Loading…",
};

export type ParkingTextKey = keyof typeof fr;

export function pt(
  locale: Locale,
  key: ParkingTextKey,
  values: Record<string, string> = {}
): string {
  const text = (locale === "fr" ? fr : en)[key];
  return Object.entries(values).reduce(
    (out, [name, value]) => out.split(`{${name}}`).join(value),
    text
  );
}

export function parkingMoney(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "fr" ? "fr-CA" : "en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}

/** Same rule as the API: 12 months gets the yearly price. */
export function parkingRent(
  lot: { rent_full_year: number; rent_short_term: number },
  months: number
): number {
  return months >= 12 ? lot.rent_full_year : lot.rent_short_term;
}
