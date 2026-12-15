import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
import { StaffLoginForm } from "@/components/auth/staff-login-form";

export const instant = false;

export const metadata: Metadata = { title: "Espace personnel / Staff sign in" };

export default async function StaffLoginPage() {
  const tAuth = await getTranslations("auth");

  return (
    <AuthShell
      title={tAuth("staffLogin")}
      subtitle={tAuth("staffOnly")}
      footer={
        <p className="text-center">
          <Link href="/login" className="text-[var(--muted-foreground)] hover:text-[var(--primary)]">
            {tAuth("backToLogin")}
          </Link>
        </p>
      }
    >
      <StaffLoginForm />
    </AuthShell>
  );
}