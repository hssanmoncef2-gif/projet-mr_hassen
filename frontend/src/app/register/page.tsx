import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const instant = false;

export const metadata: Metadata = { title: "Créer un compte / Register" };

export default async function RegisterPage() {
  const tAuth = await getTranslations("auth");

  return (
    <AuthShell
      title={tAuth("register")}
      footer={
        <p className="text-center text-[var(--muted-foreground)]">
          {tAuth("haveAccount")}{" "}
          <Link href="/login" className="font-medium text-[var(--primary)] hover:underline">
            {tAuth("patientLogin")}
          </Link>
        </p>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}