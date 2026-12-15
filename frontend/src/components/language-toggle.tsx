"use client";

import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import {
  ACCESS_TOKEN_KEY,
  LOCALE_COOKIE,
  type Locale,
} from "@/i18n/config";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

function writeLocaleCookie(next: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${next};path=/;max-age=31536000;samesite=lax`;
}

/**
 * Global FR/EN toggle (spec §19): sets the locale cookie, re-renders the
 * tree, and — when signed in — syncs the user's persisted preference.
 */
export function LanguageToggle() {
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const t = useTranslations("common");

  function switchTo(next: Locale) {
    if (next === locale) return;
    writeLocaleCookie(next);

    const token =
      typeof window !== "undefined"
        ? window.localStorage.getItem(ACCESS_TOKEN_KEY)
        : null;
    if (token) {
      fetch(`${API_BASE}/api/auth/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ language: next }),
      }).catch(() => {
        /* preference sync is best-effort */
      });
    }

    startTransition(() => router.refresh());
  }

  return (
    <div
      role="group"
      aria-label={t("language")}
      className="surface-card flex items-center gap-0.5 rounded-full p-0.5 text-xs font-semibold"
    >
      {(["fr", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => switchTo(l)}
          disabled={pending}
          aria-pressed={locale === l}
          className={`rounded-full px-2.5 py-1 uppercase transition-colors ${
            locale === l
              ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
              : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}