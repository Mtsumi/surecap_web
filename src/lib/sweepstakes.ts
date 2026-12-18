import type { AdminUser } from "./adminApi";
import type { Locale } from "./i18n";

/**
 * Montreal Living Christmas Sweepstakes (Steve, Dec 2026).
 *
 * Building administrators see a popup the first time they open the admin app
 * each day (Montreal time). It names ONE assigned test for that day; doing it
 * earns one draw entry. Entries are counted from the records the tests leave
 * (tickets, applications), so nothing new is stored here.
 *
 * To change the contest: edit the dates below, or flip `enabled` on a task.
 * Disabled tasks are skipped in the rotation (e.g. the tenant-info check stays
 * off until tenant editing exists in the app).
 */
export const SWEEPSTAKES_START = "2026-12-19"; // first day (inclusive), YYYY-MM-DD
export const SWEEPSTAKES_END = "2026-12-24"; // last day (inclusive), YYYY-MM-DD
// Prize: 2 tickets (reds) to the Montreal Canadiens game on Dec 29. Draw on Dec 25,
// winner announced by email the morning of Dec 26.

const SWEEPSTAKES_TIME_ZONE = "America/Toronto";

export type SweepstakesTask = {
  id: string;
  enabled: boolean;
  text: Record<Locale, { title: string; steps: string[] }>;
};

export const SWEEPSTAKES_TASKS: SweepstakesTask[] = [
  {
    id: "test-ticket",
    enabled: true,
    text: {
      fr: {
        title: "Ouvrir un billet d'entretien test",
        steps: [
          "Allez dans Entretien et créez un nouveau billet pour un logement de votre immeuble.",
          "Commencez le titre par « TEST » pour que personne ne se déplace.",
          "Ajoutez une photo (n'importe laquelle) et envoyez le billet.",
        ],
      },
      en: {
        title: "Open a test maintenance ticket",
        steps: [
          "Go to Maintenance and create a new ticket for a unit in your building.",
          "Start the title with “TEST” so nobody is sent out.",
          "Attach a photo (any photo) and submit the ticket.",
        ],
      },
    },
  },
  {
    id: "fake-application",
    enabled: true,
    text: {
      fr: {
        title: "Remplir une fausse demande de location",
        steps: [
          "Scannez le code QR d'une annonce de votre immeuble (ou ouvrez le lien de l'annonce).",
          "Remplissez la demande au nom de « TEST » suivi de votre nom de famille.",
          "Utilisez VOTRE propre courriel et téléphone, jamais ceux de quelqu'un d'autre.",
          "Envoyez la demande et notez tout ce qui est difficile ou ne fonctionne pas.",
        ],
      },
      en: {
        title: "Fill in a fake rental application",
        steps: [
          "Scan the QR code of a listing in your building (or open the listing link).",
          "Fill in the application under the name “TEST” plus your last name.",
          "Use YOUR own email and phone, never someone else's.",
          "Submit it and note anything that is hard or doesn't work.",
        ],
      },
    },
  },
  {
    id: "review-application",
    enabled: true,
    text: {
      fr: {
        title: "Réviser votre fausse demande",
        steps: [
          "Ouvrez Demandes et trouvez la demande « TEST » d'hier.",
          "Passez à travers la révision comme pour un vrai candidat.",
          "À la fin, REFUSEZ la demande. Ne demandez PAS de vérification de crédit.",
        ],
      },
      en: {
        title: "Review your fake application",
        steps: [
          "Open Applications and find yesterday's “TEST” application.",
          "Go through the review as you would for a real applicant.",
          "At the end, REFUSE it. Do NOT request a credit check.",
        ],
      },
    },
  },
  {
    id: "close-test-ticket",
    enabled: true,
    text: {
      fr: {
        title: "Commenter et fermer un billet test",
        steps: [
          "Ouvrez un de vos billets « TEST » dans Entretien.",
          "Ajoutez un commentaire et une photo.",
          "Fermez le billet.",
        ],
      },
      en: {
        title: "Comment on and close a test ticket",
        steps: [
          "Open one of your “TEST” tickets in Maintenance.",
          "Add a comment and a photo.",
          "Close the ticket.",
        ],
      },
    },
  },
  {
    id: "tenant-info-check",
    // Off until tenant info can be edited in the app (see GitHub issue for Mtsumi).
    enabled: false,
    text: {
      fr: {
        title: "Vérifier les coordonnées de vos locataires",
        steps: [
          "Ouvrez Locataires et choisissez votre immeuble.",
          "Comparez les téléphones et courriels avec ce que vous avez.",
          "Corrigez ce qui est faux, puis appuyez sur « Terminé ».",
        ],
      },
      en: {
        title: "Check your tenants' contact info",
        steps: [
          "Open Tenants and choose your building.",
          "Compare phones and emails with what you have.",
          "Fix anything wrong, then tap “Done”.",
        ],
      },
    },
  },
];

/** Roles that get the daily popup (building administrators; legacy "janitor"). */
export function isSweepstakesParticipant(user: AdminUser | null | undefined): boolean {
  if (!user?.active || user.is_super_admin) return false;
  const role = (user.maintenance_role ?? "").trim().toLowerCase();
  return role === "property_administrator" || role === "janitor";
}

/**
 * Organizers (super admins such as Steve and John, and the maintenance manager)
 * also see the daily popup so they know each day's task, but they can't win and
 * are never counted on the Sweepstakes page.
 */
export function isSweepstakesOrganizer(user: AdminUser | null | undefined): boolean {
  if (!user?.active) return false;
  if (user.is_super_admin) return true;
  return (user.maintenance_role ?? "").trim().toLowerCase() === "maintenance_manager";
}

/** Today's date in Montreal as YYYY-MM-DD. */
export function sweepstakesToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SWEEPSTAKES_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** The task assigned on `isoDate`, or null outside the contest / with no enabled task. */
export function sweepstakesTaskFor(isoDate: string): SweepstakesTask | null {
  if (isoDate < SWEEPSTAKES_START || isoDate > SWEEPSTAKES_END) return null;
  const tasks = SWEEPSTAKES_TASKS.filter((task) => task.enabled);
  if (!tasks.length) return null;
  const index = dayNumber(isoDate) - dayNumber(SWEEPSTAKES_START);
  return tasks[index % tasks.length];
}

export const sweepstakesCopy: Record<
  Locale,
  {
    title: string;
    prize: string;
    draw: string;
    today: string;
    entry: string;
    bonus: string;
    close: string;
    standing: (entries: number, daysLeft: number) => string;
    organizer: string;
  }
> = {
  fr: {
    title: "Concours de Noël Montreal Living",
    prize:
      "Montreal Living veut vous envoyer, vous et la personne de votre choix, au match des Canadiens de Montréal contre les Blue Jackets de Columbus le 29 décembre, dans les rouges!",
    draw: "Tirage le jour de Noël, le 25 décembre. Le gagnant sera annoncé par courriel le matin du 26.",
    today: "Votre test d'aujourd'hui",
    entry: "Faites-le aujourd'hui pour gagner 1 participation au tirage.",
    bonus:
      "Bonus : signalez un bogue ou quelque chose de mêlant à Steve pour une participation de plus.",
    close: "C'est parti!",
    organizer:
      "Vous voyez ce message comme organisateur : vous n'êtes pas admissible au tirage.",
    standing: (entries, daysLeft) =>
      `Vous avez ${entries} participation${entries === 1 ? "" : "s"}. Encore ${daysLeft} jour${daysLeft === 1 ? "" : "s"} pour en gagner!`,
  },
  en: {
    title: "Montreal Living Christmas Sweepstakes",
    prize:
      "Montreal Living wants to send you and a guest of your choice to the Montreal Canadiens vs. Columbus Blue Jackets game on December 29, in the reds!",
    draw: "Draw on Christmas Day, December 25. The winner will be announced by email the morning of the 26th.",
    today: "Your test for today",
    entry: "Do it today to earn 1 entry in the draw.",
    bonus: "Bonus: report a bug or anything confusing to Steve for one extra entry.",
    close: "Let's go!",
    organizer: "You're seeing this as an organizer: you're not eligible for the draw.",
    standing: (entries, daysLeft) =>
      `You have ${entries} entr${entries === 1 ? "y" : "ies"}. ${daysLeft} day${daysLeft === 1 ? "" : "s"} left to earn more!`,
  },
};
