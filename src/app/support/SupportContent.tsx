"use client";

import Link from "next/link";
import PublicInfoShell, { PublicInfoSection } from "@/components/PublicInfoShell";
import { useSyncedLocale } from "@/lib/useSyncedLocale";
import { PUBLIC_CONTACT_EMAIL, PUBLIC_SUPPORT_HOURS } from "@/lib/publicContact";

const copy = {
  fr: {
    title: "Aide",
    intro:
      "Soutien pour l’application mobile Montreal Living, exploitée pour Montreal Living par Jambo Devs.",
    related: "Politique de confidentialité",
    contactHeading: "Nous joindre",
    contactBody: "Écrivez-nous pour le soutien et pour les demandes liées à la confidentialité.",
    hoursHeading: "Heures",
    deleteHeading: "Suppression de compte",
    deleteBody:
      "Écrivez-nous à partir du courriel du compte, avec l’objet « Suppression de compte ». Indiquez votre nom et votre rôle (locataire, concierge, technicien ou administrateur). Nous confirmons la demande, puis nous supprimons le compte et les renseignements personnels que la loi ne nous oblige pas à conserver, par exemple certains dossiers de paie ou d’immeuble.",
    deleteLink: "Voir la politique de confidentialité",
    subject: "Suppression de compte",
  },
  en: {
    title: "Support",
    intro:
      "Help for the Montreal Living mobile app, operated for Montreal Living by Jambo Devs.",
    related: "Privacy policy",
    contactHeading: "Contact",
    contactBody: "Email us for support and for privacy requests.",
    hoursHeading: "Hours",
    deleteHeading: "Account deletion",
    deleteBody:
      "Email us from the address on your account, with the subject “Account deletion”. Include your name and your role (tenant, janitor, technician, or admin). We confirm the request, then delete the account and the personal information the law does not require us to keep, such as certain payroll or building records.",
    deleteLink: "Read the privacy policy",
    subject: "Account deletion",
  },
} as const;

export default function SupportContent() {
  const { locale, setLocale } = useSyncedLocale();
  const text = copy[locale];
  const deletionMailto = `mailto:${PUBLIC_CONTACT_EMAIL}?subject=${encodeURIComponent(text.subject)}`;

  return (
    <PublicInfoShell
      locale={locale}
      onLocaleChange={setLocale}
      title={text.title}
      intro={text.intro}
      relatedHref="/privacy"
      relatedLabel={text.related}
    >
      <PublicInfoSection heading={text.contactHeading}>
        <p>{text.contactBody}</p>
        <p>
          <a
            href={`mailto:${PUBLIC_CONTACT_EMAIL}`}
            className="font-medium text-[#3d5a45] underline-offset-2 hover:underline"
          >
            {PUBLIC_CONTACT_EMAIL}
          </a>
        </p>
      </PublicInfoSection>

      <PublicInfoSection heading={text.hoursHeading}>
        <p>{PUBLIC_SUPPORT_HOURS[locale]}</p>
      </PublicInfoSection>

      <PublicInfoSection heading={text.deleteHeading}>
        <p>{text.deleteBody}</p>
        <p>
          <a
            href={deletionMailto}
            className="font-medium text-[#3d5a45] underline-offset-2 hover:underline"
          >
            {PUBLIC_CONTACT_EMAIL}
          </a>
        </p>
        <p>
          <Link
            href="/privacy"
            className="font-medium text-[#3d5a45] underline-offset-2 hover:underline"
          >
            {text.deleteLink}
          </Link>
        </p>
      </PublicInfoSection>
    </PublicInfoShell>
  );
}
