import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ClinicPublic } from "@/lib/content";

export async function SiteFooter({ clinic }: { clinic: ClinicPublic | null }) {
  const t = await getTranslations();
  const link =
    "text-[var(--muted-foreground)] transition-colors hover:text-[var(--primary)]";
  return (
    <footer className="mt-auto border-t border-[var(--border)] bg-[var(--surface-2)]">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <Image src="/logos/logo.svg" alt="" width={32} height={32} />
            <span className="font-display text-lg font-bold tracking-tight">
              {clinic?.clinicName ?? t("common.appName")}
            </span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t("common.footerNote")}
          </p>
        </div>

        <div className="text-sm">
          <h3 className="eyebrow">{t("common.contact")}</h3>
          <ul className="mt-4 space-y-2 text-[var(--muted-foreground)]">
            {clinic?.address && (
              <li>
                {clinic.address}
                {clinic.city ? `, ${clinic.city}` : ""}
              </li>
            )}
            {clinic?.phone && <li dir="ltr" className="text-start">{clinic.phone}</li>}
            {clinic?.email && <li>{clinic.email}</li>}
          </ul>
        </div>

        <div className="text-sm">
          <h3 className="eyebrow">{t("common.appName")}</h3>
          <ul className="mt-4 space-y-2">
            <li>
              <Link href="/book" className={link}>
                {t("nav.book")}
              </Link>
            </li>
            <li>
              <Link href="/login" className={link}>
                {t("nav.login")}
              </Link>
            </li>
            <li>
              <Link href="/staff/login" className={link}>
                {t("nav.staffLogin")}
              </Link>
            </li>
            <li>
              <Link href="/lookup" className={link}>
                {t("auth.checkStatus")}
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[var(--border)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 text-xs text-[var(--muted-foreground)] sm:px-6">
          <span>{clinic?.clinicName ?? t("common.appName")}</span>
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--brass)]" />
        </div>
      </div>
    </footer>
  );
}
