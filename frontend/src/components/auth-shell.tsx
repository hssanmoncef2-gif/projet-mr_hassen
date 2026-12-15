import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * Split auth shell (v4 "Ink & Brass"): ink brand panel on the left for
 * desktop, flat form panel on the right; stacked on mobile.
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
    <main className="flex flex-1 flex-col">
      <header className="flex items-center justify-between p-4 sm:p-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/logos/logo.svg" alt="" width={32} height={32} />
          <span className="font-display text-lg font-semibold tracking-tight">
            Carevia
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </header>
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Ink brand panel — desktop only */}
        <aside className="hidden w-[42%] flex-col justify-between bg-[var(--shell)] p-10 text-[var(--shell-foreground)] lg:flex">
          <span className="h-1 w-10 bg-[var(--brass)]" aria-hidden />
          <div className="space-y-4">
            <p className="font-display text-3xl leading-snug text-white">
              {t("sideStatement")}
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-[var(--shell-muted)]">
              {t("sideNote")}
            </p>
          </div>
          <p className="text-xs text-[var(--shell-muted)]">Carevia</p>
        </aside>
        {/* Form panel */}
        <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
          <div className="surface-card rise w-full max-w-md rounded-xl p-8 sm:p-10">
            <h1 className="font-display text-3xl tracking-tight">{title}</h1>
            {subtitle && (
              <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                {subtitle}
              </p>
            )}
            <div className="mt-6">{children}</div>
            {footer && <div className="mt-6 text-sm">{footer}</div>}
          </div>
        </div>
      </div>
    </main>
  );
}