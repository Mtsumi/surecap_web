import type { Metadata } from "next";
import SupportContent from "./SupportContent";

export const metadata: Metadata = {
  title: "Aide — Montreal Living",
  description:
    "Contact, heures et suppression de compte pour l’application mobile Montreal Living.",
};

export default function SupportPage() {
  return <SupportContent />;
}
