import type { Metadata } from "next";
import RenewalVisitBookingPage from "./RenewalVisitBookingPage";

export const metadata: Metadata = {
  title: "Montreal Living — Visite de renouvellement",
  robots: { index: false },
  referrer: "no-referrer",
};

export default function Page({ params }: { params: { token: string } }) {
  return <RenewalVisitBookingPage token={params.token} />;
}
