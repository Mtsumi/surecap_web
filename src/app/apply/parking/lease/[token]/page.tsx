import type { Metadata } from "next";
import ParkingLeasePage from "./ParkingLeasePage";

export const metadata: Metadata = {
  title: "Montreal Living — Bail de stationnement",
  robots: { index: false },
  referrer: "no-referrer",
};

export default function Page({ params }: { params: { token: string } }) {
  return <ParkingLeasePage token={params.token} />;
}
