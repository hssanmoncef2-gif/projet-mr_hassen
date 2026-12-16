import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * Split auth shell (v5 "Lumen"): cobalt brand panel with a quiet dotted
 * texture on desktop, soft form card on the other side; stacked on mobile.
 * Uses logical properties so it mirrors under dir="rtl".
 */
export async function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const t = await getTranslations("auth");
  return (
    <main className="flex flex-1 flex-col lg:flex-row">
      {/* Brand panel — desktop only */}
      <aside className="relative m-4 hidden w-[44%] flex-col justify-between overflow-hidden rounded-[2rem] bg-[var(--primary)] p-12 text-[var(--primary-foreground)] lg:flex">
        <div aria-hidden className="bg-dots pointer-events-none absolute inset-0 opacity-30 [mask-image:linear-gradient(to_bottom,transparent,black_40%,black)]" />
        <Link href="/" className="relative flex items-center gap-2.5">
          <Image src="/logos/logo.svg" alt="" width={36} height={36} className="rounded-xl bg-white p-1.5" />
          <span className="font-display text-xl font-bold tracking-tight">
            Carevia
          </span>
        </Link>
        <div className="relative space-y-5">
          <span aria-hidden className="block h-1 w-12 rounded-full bg-[var(--brass)]" />
          <p className="font-display text-4xl leading-[1.15] font-semibold tracking-tight">
            {t("sideStatement")}
          </p>
          <p className="max-w-sm text-sm leading-relaxed text-white/80">
            {t("sideNote")}
          </p>
        </div>
        <p className="relative text-xs text-white/60">Carevia</p>
      </aside>

      {/* Form panel */}
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between p-4 sm:p-6 lg:justify-end">
          <Link href="/" className="flex items-center gap-2.5 lg:hidden">
            <Image src="/logos/logo.svg" alt="" width={32} height={32} />
            <span className="font-display text-lg font-bold tracking-tight">
              Carevia
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </header>
        <div className="flex flex-1 items-center justify-center p-4 pb-12 sm:p-6">
          <div className="surface-raised rise w-full max-w-md rounded-[1.75rem] p-8 sm:p-10">
            <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
            {subtitle && (
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                {subtitle}
              </p>
            )}
            <div className="mt-7">{children}</div>
            {footer && (
              <div className="mt-7 border-t border-[var(--border)] pt-6 text-sm">
                {footer}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
