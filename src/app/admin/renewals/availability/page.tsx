import { redirect } from "next/navigation";

export default function RenewalsAvailabilityRedirect() {
  redirect("/admin/scheduling");
}
