import { redirect } from "next/navigation";

export default function RenewalsHoursRedirect() {
  redirect("/admin/scheduling/hours");
}
