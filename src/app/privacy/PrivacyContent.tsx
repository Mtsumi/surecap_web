"use client";

import PublicInfoShell, { PublicInfoSection } from "@/components/PublicInfoShell";
import { useSyncedLocale } from "@/lib/useSyncedLocale";
import {
  APP_BUNDLE_ID,
  POLICY_UPDATED,
  PUBLIC_CONTACT_EMAIL,
} from "@/lib/publicContact";

const mailto = `mailto:${PUBLIC_CONTACT_EMAIL}`;

const copy = {
  fr: {
    title: "Politique de confidentialité",
    intro:
      "Comment Jambo Devs traite les renseignements personnels dans l’application mobile Montreal Living, exploitée pour Montreal Living.",
    related: "Aide et suppression de compte",
    updated: "Dernière mise à jour",
    appHeading: "L’application",
    appBody:
      "Cette politique vise l’application mobile Montreal Living, exploitée pour Montreal Living par Jambo Devs.",
    ios: "Identifiant iOS",
    android: "Nom du paquet Android",
    whoHeading: "Qui est responsable",
    whoBody:
      "Jambo Devs est responsable des renseignements personnels recueillis par l’application et l’exploite pour Montreal Living. Montreal Living s’en sert pour l’entretien, la planification et la paie de ses immeubles. La personne responsable de la protection des renseignements personnels peut être jointe à l’adresse ci-dessous.",
    collectHeading: "Renseignements recueillis",
    collect: [
      "Données de compte : nom, courriel, téléphone et rôle (locataire, concierge, technicien ou administrateur).",
      "Demandes d’entretien : le contenu de la demande, ainsi que les photos et les notes qui y sont jointes.",
      "Position de l’appareil : uniquement pendant que le personnel pointe son arrivée ou son départ sur un travail. Nous ne recueillons pas la position en arrière-plan, ni en dehors de ces pointages. Les locataires ne sont pas localisés.",
      "Caméra, photos et microphone : uniquement lorsque vous joignez un fichier (photo, vidéo ou note audio). Nous n’y accédons pas autrement.",
      "Jeton de notification : l’identifiant que l’appareil nous remet pour recevoir des avis sur les demandes et les travaux.",
      "Heures de travail et historique de pointage : pour le personnel, l’heure d’arrivée, l’heure de départ et le travail associé.",
    ],
    useHeading: "Utilisation",
    useBody:
      "Ces renseignements servent uniquement à assurer l’entretien, la planification et la paie des immeubles Montreal Living. Nous ne les vendons pas. Nous ne les utilisons pas pour la publicité ni pour une autre fin.",
    shareHeading: "Communication",
    shareBody:
      "Nous les communiquons seulement aux fournisseurs d’hébergement et de notifications que nous utilisons, et seulement pour qu’ils rendent ces services pour nous. Nous ne vendons pas les renseignements personnels et nous ne les louons pas.",
    keepHeading: "Conservation",
    keepBody:
      "Nous conservons les renseignements du compte et des demandes d’entretien tant que le compte est actif et aussi longtemps qu’il le faut pour exploiter les immeubles. Les heures et l’historique de pointage du personnel sont aussi conservés le temps exigé par la paie, les obligations fiscales et les autres devoirs de conservation. Quand un renseignement n’est plus nécessaire, nous le supprimons ou le dépersonnalisons. Si vous demandez la suppression du compte, nous supprimons les renseignements personnels que la loi ne nous oblige pas à conserver.",
    rightsHeading: "Vos droits",
    rightsIntro: "Vous pouvez nous demander :",
    rights: [
      "d’accéder aux renseignements personnels que nous détenons à votre sujet;",
      "de corriger un renseignement inexact;",
      "de supprimer vos renseignements, sous réserve des dossiers que la loi nous oblige à conserver.",
    ],
    rightsHow:
      "Écrivez-nous à partir du courriel du compte. Indiquez votre nom, votre rôle et s’il s’agit d’un accès, d’une correction ou d’une suppression. Vous pouvez aussi retirer votre consentement en demandant la suppression du compte, ou en désactivant la position, la caméra, les photos, le microphone ou les notifications dans les réglages de l’appareil. Certaines fonctions (suivi d’entretien, pointage ou dossier de paie) ne fonctionnent pas sans les renseignements dont elles ont besoin.",
    lawHeading: "Loi 25 et LPRPDE",
    lawQuebec:
      "Cette politique est publiée en langage clair en vertu de la Loi sur la protection des renseignements personnels dans le secteur privé (Québec), modernisée par la Loi modernisant des dispositions législatives en matière de protection des renseignements personnels (loi 25). Vous pouvez porter plainte auprès de la",
    lawPipeda:
      "Lorsque la Loi sur la protection des renseignements personnels et les documents électroniques (LPRPDE) s’applique, vous pouvez aussi communiquer avec le",
    cai: "Commission d’accès à l’information du Québec",
    opc: "Commissariat à la protection de la vie privée du Canada",
  },
  en: {
    title: "Privacy policy",
    intro:
      "How Jambo Devs handles personal information in the Montreal Living mobile app, operated for Montreal Living.",
    related: "Support and account deletion",
    updated: "Last updated",
    appHeading: "The app",
    appBody:
      "This policy covers the Montreal Living mobile app, operated for Montreal Living by Jambo Devs.",
    ios: "iOS bundle identifier",
    android: "Android package name",
    whoHeading: "Who is responsible",
    whoBody:
      "Jambo Devs is responsible for the personal information collected through the app, and operates it for Montreal Living. Montreal Living uses the app for maintenance, scheduling, and payroll in its buildings. The person in charge of the protection of personal information can be reached at the address below.",
    collectHeading: "Information we collect",
    collect: [
      "Account data: your name, email address, phone number, and role (tenant, janitor, technician, or admin).",
      "Maintenance requests: the request, and the photos and notes attached to it.",
      "Device location: only while staff clock in and clock out on a job. We do not collect location in the background, and we do not collect it outside those punches. Tenants are not located.",
      "Camera, photos, and microphone: only when you attach media (a photo, video, or audio note). We do not access them at any other time.",
      "Push notification token: the token this device gives us so we can deliver notifications about requests and jobs.",
      "Work hours and punch history: for staff, the clock-in time, the clock-out time, and the job they belong to.",
    ],
    useHeading: "How we use it",
    useBody:
      "We use this information only to run maintenance, scheduling, and payroll for Montreal Living buildings. We do not sell personal information. We do not use it for advertising or for any other purpose.",
    shareHeading: "Who we share it with",
    shareBody:
      "We share personal information only with the hosting and notification providers we use, and only so they can provide those services for us. We do not sell or rent personal information.",
    keepHeading: "How long we keep it",
    keepBody:
      "We keep account and maintenance information while the account is active and for as long as we need it to operate the buildings. Staff work hours and punch history are also kept for as long as payroll, tax, and other legal record-keeping duties require. When information is no longer needed, we delete it or de-identify it. If you ask us to delete your account, we delete the personal information the law does not require us to keep.",
    rightsHeading: "Your rights",
    rightsIntro: "You can ask us to:",
    rights: [
      "give you access to the personal information we hold about you;",
      "correct information that is inaccurate;",
      "delete your information, except records the law requires us to keep.",
    ],
    rightsHow:
      "Email us from the address on the account. Include your name, your role, and whether you want access, a correction, or deletion. You can also withdraw consent by asking us to delete the account, or by turning off location, camera, photos, microphone, or notifications in your device settings. Some features (maintenance updates, clock-in, or pay records) will not work without the information they need.",
    lawHeading: "Quebec Law 25 and PIPEDA",
    lawQuebec:
      "This policy is published in plain language under Quebec’s Act respecting the protection of personal information in the private sector, as modernized by the Act to modernize legislative provisions as regards the protection of personal information (Law 25). You may file a complaint with the",
    lawPipeda:
      "Where the Personal Information Protection and Electronic Documents Act (PIPEDA) applies, you may also contact the",
    cai: "Commission d’accès à l’information du Québec",
    opc: "Office of the Privacy Commissioner of Canada",
  },
} as const;

export default function PrivacyContent() {
  const { locale, setLocale } = useSyncedLocale();
  const text = copy[locale];

  return (
    <PublicInfoShell
      locale={locale}
      onLocaleChange={setLocale}
      title={text.title}
      intro={text.intro}
      relatedHref="/support"
      relatedLabel={text.related}
    >
      <PublicInfoSection heading={text.appHeading}>
        <p>{text.appBody}</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            {text.ios}: <span className="font-medium text-[#292524]">{APP_BUNDLE_ID}</span>
          </li>
          <li>
            {text.android}: <span className="font-medium text-[#292524]">{APP_BUNDLE_ID}</span>
          </li>
        </ul>
      </PublicInfoSection>

      <PublicInfoSection heading={text.whoHeading}>
        <p>{text.whoBody}</p>
        <p>
          <a
            href={mailto}
            className="font-medium text-[#3d5a45] underline-offset-2 hover:underline"
          >
            {PUBLIC_CONTACT_EMAIL}
          </a>
        </p>
      </PublicInfoSection>

      <PublicInfoSection heading={text.collectHeading}>
        <ul className="list-disc space-y-2 pl-5">
          {text.collect.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </PublicInfoSection>

      <PublicInfoSection heading={text.useHeading}>
        <p>{text.useBody}</p>
      </PublicInfoSection>

      <PublicInfoSection heading={text.shareHeading}>
        <p>{text.shareBody}</p>
      </PublicInfoSection>

      <PublicInfoSection heading={text.keepHeading}>
        <p>{text.keepBody}</p>
      </PublicInfoSection>

      <PublicInfoSection heading={text.rightsHeading}>
        <p>{text.rightsIntro}</p>
        <ul className="list-disc space-y-2 pl-5">
          {text.rights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p>{text.rightsHow}</p>
      </PublicInfoSection>

      <PublicInfoSection heading={text.lawHeading}>
        <p>
          {text.lawQuebec}{" "}
          <a
            href="https://www.cai.gouv.qc.ca"
            className="font-medium text-[#3d5a45] underline-offset-2 hover:underline"
          >
            {text.cai}
          </a>.
        </p>
        <p>
          {text.lawPipeda}{" "}
          <a
            href="https://www.priv.gc.ca"
            className="font-medium text-[#3d5a45] underline-offset-2 hover:underline"
          >
            {text.opc}
          </a>.
        </p>
      </PublicInfoSection>

      <p className="mt-8 text-sm text-[#78716c]">
        {text.updated}: {POLICY_UPDATED[locale]}
      </p>
    </PublicInfoShell>
  );
}
