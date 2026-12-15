import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const instant = false;

export const metadata: Metadata = { title: "Connexion / Sign in" };

export default async function LoginPage() {
  const tAuth = await getTranslations("auth");
  const tNav = await getTranslations("nav");

  return (
    <AuthShell
      title={tAuth("patientLogin")}
      footer={
        <div className="space-y-2 text-center">
          <p className="text-[var(--muted-foreground)]">
            {tAuth("noAccount")}{" "}
            <Link href="/register" className="font-medium text-[var(--primary)] hover:underline">
              {tAuth("register")}
            </Link>
          </p>
          <p>
            <Link href="/forgot-password" className="text-[var(--muted-foreground)] hover:text-[var(--primary)]">
              {tAuth("forgotPassword")}
            </Link>
          </p>
          <p className="pt-2">
            <Link href="/staff/login" className="text-xs text-[var(--muted-foreground)] hover:text-[var(--primary)]">
              {tNav("staffLogin")}
            </Link>
          </p>
        </div>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}