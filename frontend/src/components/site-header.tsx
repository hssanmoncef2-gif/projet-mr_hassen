import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { NotificationsBell } from "@/components/notifications-bell";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * Public site header: brand, section anchors, language/theme toggles,
 * booking CTA and login links. Used by the landing page.
 * v5 "Lumen": translucent blurred bar, pill nav links, logical spacing (RTL-safe).
 */
export async function SiteHeader({ clinicName }: { clinicName?: string | null }) {
  const t = await getTranslations();
  const navLink =
    "rounded-full px-3.5 py-2 transition-colors hover:bg-[var(--accent)] hover:text-[var(--primary)]";
  return (
    <header className="sticky top-3 z-40 mx-auto w-[min(100%-1.5rem,72rem)] px-0">
      <div className="glass-bar flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-full py-2.5 ps-5 pe-2.5 sm:ps-6">
        <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <Image src="/logos/logo.svg" alt="" width={36} height={36} priority />
          <span className="font-display whitespace-nowrap text-xl font-bold tracking-tight">
            {clinicName || t("common.appName")}
          </span>
        </Link>

        <nav className="hidden shrink-0 items-center gap-1 text-sm font-medium whitespace-nowrap text-[var(--muted-foreground)] md:flex" aria-label={t("common.appName")}>
          <a href="#services" className={navLink}>
            {t("common.services")}
          </a>
          <a href="#doctors" className={navLink}>
            {t("common.doctors")}
          </a>
          <a href="#hours" className={navLink}>
            {t("common.openingHours")}
          </a>
          <a href="#faq" className={navLink}>
            {t("landing.faqTitle")}
          </a>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <NotificationsBell />
          <LanguageToggle />
          <ThemeToggle />
          <Link
            href="/login"
            className="hidden whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--primary)] lg:inline-block"
          >
            {t("nav.login")}
          </Link>
          <Link
            href="/book"
            className="btn-primary whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            {t("common.bookNow")}
          </Link>
        </div>
        </div>
      </div>
    </header>
  );
}
