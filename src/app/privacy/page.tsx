import type { Metadata } from "next";
import PrivacyContent from "./PrivacyContent";

export const metadata: Metadata = {
  title: "Politique de confidentialité — Montreal Living",
  description:
    "Politique de confidentialité de l’application mobile Montreal Living.",
};

export default function PrivacyPage() {
  return <PrivacyContent />;
}
