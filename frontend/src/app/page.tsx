import { Suspense } from "react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { getApiHealth } from "@/lib/api";

/**
 * Locale is cookie-based (per-request), so this route cannot be prerendered
 * under Cache Components — declare it dynamic instead of blocking.
 */
export const instant = false;

async function ApiStatusChip() {
  const t = await getTranslations("common");
  let label = t("error");
  let ok = false;
  try {
    const health = await getApiHealth();
    ok = health.status === "ok";
    const db = health.info?.database?.status ?? "?";
    label = ok ? `API · DB ${db}` : "API degraded";
  } catch {
    /* backend not running yet — chip stays red */
  }
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium ${
        ok
          ? "bg-emerald-100/80 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
          : "bg-rose-100/80 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${ok ? "bg-emerald-500" : "bg-rose-500"}`}
      />
      {label}
    </span>
  );
}

export default async function HomePage() {
  const t = await getTranslations();

  return (
    <main className="flex flex-1 flex-col">
      <header className="flex items-center justify-between p-4 sm:p-6">
        <Image src="/logos/logo.svg" alt="" width={36} height={36} />
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center p-6">
        <div className="glass-panel w-full max-w-xl rounded-3xl p-10 text-center">
          <Image
            src="/logos/logo.svg"
            alt={t("common.appName")}
            width={72}
            height={72}
            className="mx-auto mb-6"
            priority
          />
          <h1 className="text-4xl font-semibold tracking-tight">
            {t("common.appName")}
          </h1>
          <p className="mt-3 text-lg text-[var(--muted-foreground)]">
            {t("common.tagline")}
          </p>
          <div className="mt-8">
            <Suspense
              fallback={
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--muted)] px-4 py-1.5 text-sm font-medium text-[var(--muted-foreground)]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--muted-foreground)]" />
                  {t("common.loading")}
                </span>
              }
            >
              <ApiStatusChip />
            </Suspense>
          </div>
          <p className="mt-8 text-xs text-[var(--muted-foreground)]">
            Foundation scaffold (Phase 1) — landing page, booking and dashboards
            come in later phases.
          </p>
        </div>
      </div>
    </main>
  );
}