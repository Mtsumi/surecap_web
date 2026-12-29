import type { Metadata } from "next";
import { Suspense } from "react";
import EditApplication from "./EditApplication";

export const metadata: Metadata = { robots: { index: false, follow: false } };

type Props = { params: { token: string } };

export default function EditApplicationPage({ params }: Props) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-slate-500">Loading…</p>}>
      <EditApplication token={params.token} />
    </Suspense>
  );
}
