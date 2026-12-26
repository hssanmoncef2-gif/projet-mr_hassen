"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth-client";

export function AccountLink() {
  const { user } = useAuth();
  const t = useTranslations("nav");
  const href =
    user?.type === "PATIENT"
      ? "/appointments"
      : user?.staff?.doctorId
        ? "/doctor"
        : user
          ? "/staff"
          : "/login";
  const label =
    user?.type === "PATIENT"
      ? t("myAppointments")
      : user
        ? t("staffLogin")
        : t("login");

  return (
    <Link
      href={href}
      className="whitespace-nowrap rounded-full px-2.5 py-2 text-[13px] font-semibold transition-colors hover:bg-[var(--accent)] hover:text-[var(--primary)]"
    >
      {label}
    </Link>
  );
}
