import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
import { ResetForm } from "@/components/auth/reset-form";

export const instant = false;

export const metadata: Metadata = { title: "Réinitialiser / Reset password" };

export default async function ResetPasswordPage() {
  const tAuth = await getTranslations("auth");

  return (
    <AuthShell title={tAuth("resetPassword")}>
      <Suspense fallback={<p>…</p>}>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}