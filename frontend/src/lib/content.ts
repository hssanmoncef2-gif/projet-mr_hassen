/**
 * Server-side content helpers for public pages (Phase 4).
 * All data comes from the Carevia API — no hardcoded clinic content in the UI.
 */

const API_BASE =
  process.env.API_ORIGIN?.replace(/\/$/, "") ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export type Locale = "fr" | "en";

/** Pick the localized field from a bilingual record. */
export function pick(
  obj: object,
  locale: Locale,
  base: "name" | "description" | "question" | "answer" | "quote" | "tagline" | "intro" | "bio",
): string | null {
  const record = obj as Record<string, unknown>;
  const fr = record[`${base}Fr`] as string | null | undefined;
  const en = record[`${base}En`] as string | null | undefined;
  return (locale === "fr" ? fr ?? en : en ?? fr) ?? null;
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`API ${res.status} on ${path}`);
  return res.json();
}

/** Best-effort fetch: returns null instead of throwing (landing degrades gracefully). */
export async function apiGetSafe<T>(path: string): Promise<T | null> {
  try {
    return await apiGet<T>(path);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- shapes

export interface Specialty {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr?: string | null;
  descriptionEn?: string | null;
  imageUrl?: string | null;
}

export interface Service {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr?: string | null;
  descriptionEn?: string | null;
  imageUrl?: string | null;
  defaultDurationMin: number;
  autoConfirm: boolean;
  specialty: { id: string; slug: string; nameFr: string; nameEn: string };
}

export interface Doctor {
  id: string;
  firstName: string;
  lastName: string;
  photoUrl?: string | null;
  bioFr?: string | null;
  bioEn?: string | null;
  specialties: Array<{ id: string; slug: string; nameFr: string; nameEn: string }>;
}

export interface OpeningHour {
  dayOfWeek: number;
  isOpen: boolean;
  openMinute?: number | null;
  closeMinute?: number | null;
}

export interface ClinicPublic {
  clinicName: string;
  taglineFr?: string | null;
  taglineEn?: string | null;
  introFr?: string | null;
  introEn?: string | null;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  logoUrl?: string | null;
  openingHours?: OpeningHour[];
}

export interface Testimonial {
  id: string;
  authorName: string;
  authorLocation?: string | null;
  quoteFr: string;
  quoteEn: string;
  rating: number;
}

export interface Faq {
  id: string;
  questionFr: string;
  questionEn: string;
  answerFr: string;
  answerEn: string;
}

export function formatMinutes(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Known specialty slug -> placeholder image path (documented, replaceable). */
export function specialtyImage(slug: string): string {
  const known = ["general-medicine", "dentistry", "pediatrics", "cardiology"];
  return known.includes(slug)
    ? `/images/services/${slug}.jpg`
    : "/images/services/general-medicine.jpg";
}

export function doctorImage(photoUrl: string | null | undefined, index: number): string {
  if (photoUrl) return photoUrl;
  return `/images/doctors/doctor-${(index % 2) + 1}.jpg`;
}