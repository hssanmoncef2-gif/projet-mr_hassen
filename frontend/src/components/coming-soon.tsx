"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-client";

/**
 * Temporary shell for dashboard routes still being built (Phase 4 continues).
 * Shows auth state + sign-out so journeys remain navigable.
 */
export function ComingSoon({ area }: { area: string }) {
  const t = useTranslations("common");
  const tNav = useTranslations("nav");
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="surface-card w-full max-w-lg rounded-3xl p-10 text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight">
          {tNav(area === "admin" ? "admin" : area === "doctor" ? "calendar" : "dashboard")}
        </h1>
        <p className="mt-3 text-[var(--muted-foreground)]">
          {t("comingSoon")} — {area}
        </p>
        <div className="mt-6 text-sm text-[var(--muted-foreground)]">
          {loading ? (
            <p>{t("loading")}</p>
          ) : user ? (
            <p>
              {user.firstName} {user.lastName} · {user.email}
            </p>
          ) : (
            <p>{t("notSignedIn")}</p>
          )}
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl border border-[var(--border)] px-5 py-2 text-sm font-medium transition-colors hover:text-[var(--primary)]"
          >
            {tNav("home")}
          </Link>
          {user ? (
            <Button
              variant="outline"
              onClick={async () => {
                await logout();
                router.push("/");
                router.refresh();
              }}
            >
              {t("logout")}
            </Button>
          ) : (
            <Link
              href="/login"
              className="rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-medium text-[var(--primary-foreground)]"
            >
              {tNav("login")}
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}