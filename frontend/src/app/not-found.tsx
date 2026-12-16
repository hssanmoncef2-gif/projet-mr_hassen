import Link from "next/link";
import { getTranslations } from "next-intl/server";

/** Cookie-based locale makes routes dynamic under Cache Components. */
export const instant = false;

export default async function NotFound() {
  const t = await getTranslations();
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--card)] p-10 text-center shadow-sm">
        <p className="font-display text-6xl font-bold text-[var(--primary)]">404</p>
        <h1 className="mt-4 text-xl font-semibold">{t("common.error")}</h1>
        <Link
          href="/"
          className="mt-6 inline-flex items-center rounded-full bg-[var(--primary)] px-5 py-2 text-sm font-medium text-[var(--primary-foreground)] transition-opacity hover:opacity-90"
        >
          {t("nav.home")}
        </Link>
      </div>
    </main>
  );
}