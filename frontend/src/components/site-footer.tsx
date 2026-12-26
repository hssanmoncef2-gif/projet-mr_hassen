import { Brand } from "@/components/brand";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ClinicPublic } from "@/lib/content";

/**
 * Deep-forest editorial footer — the closing anchor of the public pages.
 * The `forest-band` wash mixes the brand primary toward near-black, so it
 * stays dark in both themes (a deliberate 10% accent against the ivory canvas).
 */
export async function SiteFooter({ clinic }: { clinic: ClinicPublic | null }) {
  const t = await getTranslations();
  const link =
    "text-[#edeee4]/65 transition-colors duration-200 hover:text-[#edeee4]";
  const columnTitle =
    "text-[11px] font-semibold tracking-[0.08em] text-[var(--brass)] uppercase";
  return (
    <footer className="forest-band mt-auto">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <Brand />
            <span className="font-display text-lg font-bold tracking-tight">
              {clinic?.clinicName ?? t("common.appName")}
            </span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#edeee4]/65">
            {t("common.footerNote")}
          </p>
        </div>

        <div className="text-sm">
          <h3 className={columnTitle}>{t("common.contact")}</h3>
          <ul className="mt-4 space-y-2 text-[#edeee4]/65">
            {clinic?.address && (
              <li>
                {clinic.address}
                {clinic.city ? `, ${clinic.city}` : ""}
              </li>
            )}
            {clinic?.phone && (
              <li dir="ltr" className="text-start">
                {clinic.phone}
              </li>
            )}
            {clinic?.email && <li>{clinic.email}</li>}
          </ul>
        </div>

        <div className="text-sm">
          <h3 className={columnTitle}>{t("common.appName")}</h3>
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
      <div className="border-t border-[#edeee4]/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 text-xs text-[#edeee4]/50 sm:px-6">
          <span>{clinic?.clinicName ?? t("common.appName")}</span>
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]" />
        </div>
      </div>
    </footer>
  );
}