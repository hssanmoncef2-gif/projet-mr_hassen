export const LOCALES = ["fr", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "fr";
export const LOCALE_COOKIE = "carevia_locale";

/** localStorage key for the patient/staff JWT access token. */
export const ACCESS_TOKEN_KEY = "carevia_at";