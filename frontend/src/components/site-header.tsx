import { Brand } from "./brand";
import { AccountLink } from "./account-link";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { NotificationsBell } from "@/components/notifications-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { MobileSiteMenu } from "./mobile-site-menu";

/**
 * Public site header: brand, section anchors, language/theme toggles,
 * booking CTA and login links. Used by the landing page.
 * v5 "Lumen": translucent blurred bar, pill nav links, logical spacing (RTL-safe).
 */
export async function SiteHeader({
  clinicName,
}: {
  clinicName?: string | null;
}) {
  const t = await getTranslations();
  const navLink =
    "rounded-full px-3 py-2 text-sm transition-colors hover:bg-[var(--accent)] hover:text-[var(--primary)]";
  return (
    <header className="clinic-header sticky top-0 z-40">
      <div className="mx-auto max-w-[1600px]">
        <div className="flex w-full items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <Brand />
            <span className="font-display whitespace-nowrap text-xl font-bold tracking-tight">
              {clinicName || t("common.appName")}
            </span>
          </Link>

          <nav
            className="hidden shrink-0 items-center gap-1 font-medium whitespace-nowrap text-[var(--muted-foreground)] 2xl:flex"
            aria-label={t("common.appName")}
          >
            <Link href="/#services" className={navLink}>
              {t("common.services")}
            </Link>
            <Link href="/#doctors" className={navLink}>
              {t("common.doctors")}
            </Link>
            <Link href="/#hours" className={navLink}>
              {t("common.openingHours")}
            </Link>
            <Link href="/#faq" className={navLink}>
              {t("landing.faqTitle")}
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-1">
            <NotificationsBell />
            <LanguageToggle />
            <ThemeToggle />
            <AccountLink />
            <MobileSiteMenu links={[
              { href: "/book", label: t("common.bookNow") },
              { href: "/login", label: t("auth.patientLogin") },
              { href: "/#services", label: t("common.services") },
              { href: "/#doctors", label: t("common.doctors") },
              { href: "/#hours", label: t("common.openingHours") },
              { href: "/#faq", label: t("landing.faqTitle") },
            ]} />
            <Link
              href="/book"
              className="header-cta btn-primary hidden whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold lg:inline-flex"
            >
              {t("common.bookNow")}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
