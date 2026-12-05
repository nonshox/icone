import { redirect } from "next/navigation";

export default function Page() {
  redirect("/barber-account?tab=customers");
}
