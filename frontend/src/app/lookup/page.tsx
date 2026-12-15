import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
import { LookupForm } from "@/components/auth/lookup-form";

export const instant = false;

export const metadata: Metadata = { title: "Statut de réservation / Booking status" };

export default async function LookupPage() {
  const tAuth = await getTranslations("auth");

  return (
    <AuthShell
      title={tAuth("checkStatus")}
      subtitle={tAuth("bookingReference")}
    >
      <LookupForm />
    </AuthShell>
  );
}