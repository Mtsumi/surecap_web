import type { Locale } from "./i18n";

const copy = {
  fr: {
    loading: "Chargement…",
    expiredTitle: "Ce lien a expiré",
    expiredBody:
      "Ce lien de réservation n’est plus valide. Utilisez le lien du courriel ou du texto le plus récent, ou contactez votre concierge.",
    bookTitle: "Réserver une heure avec {name}",
    unitLine: "{building} · Logement {unit}",
    pickDay: "Choisissez un jour",
    pickTime: "Choisissez une heure",
    noSlotsDay: "Aucune heure libre ce jour-là.",
    noSlots: "Aucune heure n’est offerte pour les 14 prochains jours.",
    confirmTitle: "Confirmer cette heure",
    confirm: "Confirmer",
    back: "Retour",
    bookedTitle: "Visite réservée",
    bookedBody: "Votre visite est prévue le {when}.",
    changeTime: "Changer l’heure",
    cancel: "Annuler",
    cancelConfirm: "Annuler cette visite?",
    cancelYes: "Oui, annuler",
    keepVisit: "Garder la visite",
    cancelled: "La visite a été annulée. Vous pouvez choisir une autre heure.",
    slotTaken: "Cette heure vient d’être prise.",
    cantMakeIt: "Aucune de ces heures ne me convient",
    cantMakeItHint: "Dites-nous ce qui vous arrange. {name} vous contactera.",
    send: "Envoyer",
    thanks: "Merci, {name} vous contactera.",
    help: "Besoin d’aide?",
    error: "Une erreur s’est produite. Réessayez.",
    messageRequired: "Écrivez un court message avant d’envoyer.",
  },
  en: {
    loading: "Loading…",
    expiredTitle: "This link has expired",
    expiredBody:
      "This booking link is no longer valid. Use the link in your most recent email or text, or contact your janitor.",
    bookTitle: "Book a time with {name}",
    unitLine: "{building} · Unit {unit}",
    pickDay: "Choose a day",
    pickTime: "Choose a time",
    noSlotsDay: "No open times on this day.",
    noSlots: "No times are offered in the next 14 days.",
    confirmTitle: "Confirm this time",
    confirm: "Confirm",
    back: "Back",
    bookedTitle: "Visit booked",
    bookedBody: "Your visit is set for {when}.",
    changeTime: "Change time",
    cancel: "Cancel",
    cancelConfirm: "Cancel this visit?",
    cancelYes: "Yes, cancel",
    keepVisit: "Keep the visit",
    cancelled: "The visit was cancelled. You can pick another time.",
    slotTaken: "That time was just taken.",
    cantMakeIt: "None of these times work for me",
    cantMakeItHint: "Tell us what works. {name} will contact you.",
    send: "Send",
    thanks: "Thanks, {name} will contact you.",
    help: "Need help?",
    error: "Something went wrong. Please try again.",
    messageRequired: "Write a short message before sending.",
  },
} as const;

export type RenewalVisitTextKey = keyof (typeof copy)["en"];

export function visitText(
  locale: Locale,
  key: RenewalVisitTextKey,
  vars?: Record<string, string>
): string {
  let text: string = copy[locale][key];
  if (!vars) return text;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, value);
  }
  return text;
}
