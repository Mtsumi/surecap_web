import type { Metadata } from "next";
import TenantVisitPage from "./TenantVisitPage";

export const metadata: Metadata = {
  title: "Montreal Living - Visite / Visit",
  robots: { index: false },
  referrer: "no-referrer",
};

export default function Page({
  params,
  searchParams,
}: {
  params: { token: string };
  searchParams: { choice?: string };
}) {
  return <TenantVisitPage token={params.token} choice={searchParams.choice} />;
}
