import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { NotificationsBell } from "@/components/notifications-bell";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * Public site header: brand, section anchors, language/theme toggles,
 * booking CTA and login links. Used by the landing page.
 */
export async function SiteHeader({ clinicName }: { clinicName?: string | null }) {
  const t = await getTranslations();
  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--glass-border)] bg-[var(--glass)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/logos/logo.svg" alt="" width={34} height={34} priority />
          <span className="text-lg font-semibold tracking-tight">
            {clinicName || t("common.appName")}
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-[var(--muted-foreground)] md:flex" aria-label={t("common.appName")}>
          <a href="#services" className="transition-colors hover:text-[var(--primary)]">
            {t("common.services")}
          </a>
          <a href="#doctors" className="transition-colors hover:text-[var(--primary)]">
            {t("common.doctors")}
          </a>
          <a href="#hours" className="transition-colors hover:text-[var(--primary)]">
            {t("common.openingHours")}
          </a>
          <a href="#faq" className="transition-colors hover:text-[var(--primary)]">
            {t("landing.faqTitle")}
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <NotificationsBell />
          <LanguageToggle />
          <ThemeToggle />
          <Link
            href="/login"
            className="hidden rounded-full px-4 py-2 text-sm font-medium text-[var(--foreground)] transition-colors hover:text-[var(--primary)] sm:inline-block"
          >
            {t("nav.login")}
          </Link>
          <Link
            href="/book"
            className="rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-medium text-[var(--primary-foreground)] shadow-sm transition-opacity hover:opacity-90"
          >
            {t("common.bookNow")}
          </Link>
        </div>
      </div>
    </header>
  );
}