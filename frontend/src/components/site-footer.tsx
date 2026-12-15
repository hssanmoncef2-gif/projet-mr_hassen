import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ClinicPublic } from "@/lib/content";

export async function SiteFooter({ clinic }: { clinic: ClinicPublic | null }) {
  const t = await getTranslations();
  return (
    <footer className="mt-auto border-t border-[var(--glass-border)] bg-[var(--glass)] backdrop-blur-xl">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5">
            <Image src="/logos/logo.svg" alt="" width={30} height={30} />
            <span className="font-semibold">
              {clinic?.clinicName ?? t("common.appName")}
            </span>
          </div>
          <p className="mt-3 text-sm text-[var(--muted-foreground)]">
            {t("common.footerNote")}
          </p>
        </div>

        <div className="text-sm">
          <h3 className="font-semibold">{t("common.contact")}</h3>
          <ul className="mt-3 space-y-1.5 text-[var(--muted-foreground)]">
            {clinic?.address && (
              <li>
                {clinic.address}
                {clinic.city ? `, ${clinic.city}` : ""}
              </li>
            )}
            {clinic?.phone && <li>{clinic.phone}</li>}
            {clinic?.email && <li>{clinic.email}</li>}
          </ul>
        </div>

        <div className="text-sm">
          <h3 className="font-semibold">{t("common.appName")}</h3>
          <ul className="mt-3 space-y-1.5">
            <li>
              <Link href="/book" className="text-[var(--muted-foreground)] transition-colors hover:text-[var(--primary)]">
                {t("nav.book")}
              </Link>
            </li>
            <li>
              <Link href="/login" className="text-[var(--muted-foreground)] transition-colors hover:text-[var(--primary)]">
                {t("nav.login")}
              </Link>
            </li>
            <li>
              <Link href="/staff/login" className="text-[var(--muted-foreground)] transition-colors hover:text-[var(--primary)]">
                {t("nav.staffLogin")}
              </Link>
            </li>
            <li>
              <Link href="/lookup" className="text-[var(--muted-foreground)] transition-colors hover:text-[var(--primary)]">
                {t("auth.checkStatus")}
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}