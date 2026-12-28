import { Suspense } from "react";
import type { Metadata } from "next";
import ParkingApplyForm from "./ParkingApplyForm";

export const metadata: Metadata = {
  title: "Montreal Living — Stationnement",
};

export default function ParkingApplyPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-slate-500">Chargement…</p>}>
      <ParkingApplyForm />
    </Suspense>
  );
}
