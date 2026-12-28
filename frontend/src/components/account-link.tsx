"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth-client";
import { LogOut } from "lucide-react";

export function AccountLink() {
  const { user, logout } = useAuth();
  const t = useTranslations("nav");
  const router = useRouter();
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
    <div className="flex items-center gap-1">
      <Link href={href}
        className="whitespace-nowrap rounded-full px-2.5 py-2 text-[13px] font-semibold transition-colors hover:bg-[var(--accent)] hover:text-[var(--primary)]">
        {label}
      </Link>
      {user && (
        <button type="button" onClick={async () => {
          await logout();
          router.push("/");
          router.refresh();
        }} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-2 text-[13px] font-semibold transition-colors hover:bg-[var(--accent)] hover:text-[var(--primary)]">
          <LogOut size={15} aria-hidden />
          {t("logout")}
        </button>
      )}
    </div>
  );
}
