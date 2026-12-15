import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
import { ForgotForm } from "@/components/auth/forgot-form";

export const instant = false;

export const metadata: Metadata = { title: "Mot de passe oublié / Forgot password" };

export default async function ForgotPasswordPage() {
  const tAuth = await getTranslations("auth");

  return (
    <AuthShell title={tAuth("forgotPassword")}>
      <ForgotForm />
    </AuthShell>
  );
}