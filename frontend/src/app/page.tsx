import Image from "next/image";
import Link from "next/link";
import { Baby, HeartPulse, Stethoscope } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { HeroIllustration } from "@/components/hero-illustration";
import { Reveal } from "@/components/reveal";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import {
  apiGetSafe,
  formatMinutes,
  pick,
  type ClinicPublic,
  type Doctor,
  type Faq,
  type Service,
  type Testimonial,
} from "@/lib/content";

const SPECIALTY_ICONS: Record<string, typeof Stethoscope> = {
  cardiology: HeartPulse,
  pediatrics: Baby,
};

/** Warm icon panel shown when a service has no uploaded image. */
function SpecialtyIcon({ slug }: { slug: string }) {
  const Icon = SPECIALTY_ICONS[slug] ?? Stethoscope;
  return (
    <div className="flex h-full items-center justify-center bg-[var(--primary-soft)] text-[var(--primary)]">
      <Icon className="size-10" aria-hidden />
    </div>
  );
}

/**
 * Clinic landing page (spec §7): introduction, services, doctors, opening
 * hours, contact, testimonials, FAQ and a clear booking action. All content
 * comes from the API (admin-configurable) — nothing hardcoded.
 */
export const instant = false; // cookie-based locale => dynamic route

export default async function LandingPage() {
  const locale = (await getLocale()) === "en" ? "en" : "fr";
  const t = await getTranslations();

  const [clinic, services, doctors, landing] =
    await Promise.all([
      apiGetSafe<ClinicPublic & { openingHours?: Array<{ dayOfWeek: number; isOpen: boolean; openMinute?: number | null; closeMinute?: number | null }> }>(
        "/api/clinic/public",
      ),
      apiGetSafe<Service[]>("/api/services"),
      apiGetSafe<Doctor[]>("/api/doctors"),
      apiGetSafe<{ testimonials: Testimonial[]; faqs: Faq[] }>("/api/landing"),
    ]);

  const testimonials = landing?.testimonials ?? [];
  const faqs = landing?.faqs ?? [];
  const openingHours = [...(clinic?.openingHours ?? [])].sort((a, b) =>
    a.dayOfWeek === 0 ? 1 : b.dayOfWeek === 0 ? -1 : a.dayOfWeek - b.dayOfWeek,
  );

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader clinicName={clinic?.clinicName} />

      <main className="flex-1">
        {/* ---------------------------------------------------------- hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="bg-dots pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:py-28">
            <Reveal>
              <p className="surface-card inline-flex items-center gap-2.5 rounded-full py-1.5 ps-2.5 pe-4 text-sm font-semibold text-[var(--foreground)]">
                <span aria-hidden className="size-2 rounded-full bg-[var(--brass)]" />
                {clinic?.clinicName ?? t("common.appName")}
              </p>
              <h1 className="mt-6 text-5xl leading-[1.04] font-bold tracking-tight sm:text-6xl lg:text-7xl">
                {t("landing.heroTitle")}
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-[var(--muted-foreground)]">
                {pick(
                  (clinic ?? {}) as Record<string, unknown>,
                  locale,
                  "intro",
                ) ?? t("landing.heroSubtitle")}
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link
                  href="/book"
                  className="btn-primary rounded-full px-7 py-3.5 text-sm font-semibold"
                >
                  {t("landing.bookCta")}
                </Link>
                <Link
                  href="/lookup"
                  className="btn-outline rounded-full px-7 py-3.5 text-sm font-semibold"
                >
                  {t("auth.checkStatus")}
                </Link>
              </div>
            </Reveal>
            <Reveal delay={0.15}>
              <div className="surface-raised overflow-hidden rounded-[2rem] p-2">
                <HeroIllustration className="h-72 w-full rounded-[1.5rem] sm:h-80 lg:h-[26rem]" />
              </div>
            </Reveal>
          </div>
        </section>

        {/* ------------------------------------------------------ services */}
        <section id="services" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <Reveal>
            <p className="eyebrow">{t("common.services")}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              {t("landing.servicesTitle")}
            </h2>
            <p className="mt-2 max-w-2xl text-[var(--muted-foreground)]">
              {t("landing.servicesSubtitle")}
            </p>
          </Reveal>
          {/* Ruled editorial list — two hairline-separated columns */}
          <div className="surface-card mt-8 grid gap-x-12 rounded-3xl p-6 sm:grid-cols-2 sm:p-8">
            {[0, 1].map((col) => {
              const rows = (services ?? []).filter((_, i) => i % 2 === col);
              return (
                <div key={col} className="flex flex-col">
                  {rows.map((service, j) => (
                    <Reveal key={service.id} delay={j * 0.04}>
                      <Link
                        href={`/book?service=${service.id}`}
                        className="group flex items-start gap-4 rounded-2xl border-t border-[var(--border)] px-3 py-5 transition-colors first:border-t-0 first:pt-0 hover:bg-[var(--accent)]/60 hover:text-[var(--primary)]"
                      >
                        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] transition-transform duration-500 group-hover:scale-105 group-hover:border-[var(--primary)]">
                          {service.imageUrl ? (
                            <Image
                              src={service.imageUrl}
                              alt=""
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <SpecialtyIcon slug={service.specialty.slug} />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <h3 className="font-display text-lg leading-snug font-semibold">
                              {pick(service, locale, "name")}
                            </h3>
                            <span className="shrink-0 text-xs tabular-nums text-[var(--muted-foreground)]">
                              {t("landing.duration", {
                                min: service.defaultDurationMin,
                              })}
                            </span>
                          </div>
                          {(pick(service, locale, "description") ?? "")
                            .length > 0 && (
                            <p className="mt-1 line-clamp-2 text-sm text-[var(--muted-foreground)]">
                              {pick(service, locale, "description")}
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`rounded-full px-2.5 py-1 font-semibold ${
                                service.autoConfirm
                                  ? "bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed)]"
                                  : "bg-[var(--status-pending-bg)] text-[var(--status-pending)]"
                              }`}
                            >
                              {service.autoConfirm
                                ? t("landing.autoConfirm")
                                : t("landing.approvalRequired")}
                            </span>
                            <span className="text-[var(--muted-foreground)]">
                              {pick(service.specialty, locale, "name")}
                            </span>
                          </div>
                        </div>
                      </Link>
                    </Reveal>
                  ))}
                </div>
              );
            })}
          </div>
          {(services ?? []).length === 0 && (
            <p className="mt-6 text-[var(--muted-foreground)]">
              {t("common.noResults")}
            </p>
          )}
        </section>

        {/* ------------------------------------------------------- doctors */}
        <section id="doctors" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <Reveal>
            <p className="eyebrow">{t("common.doctors")}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              {t("landing.doctorsTitle")}
            </h2>
            <p className="mt-2 text-[var(--muted-foreground)]">
              {t("landing.doctorsSubtitle")}
            </p>
          </Reveal>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(doctors ?? []).map((doctor, i) => (
              <Reveal key={doctor.id} delay={i * 0.05}>
                <div className="surface-card lift group overflow-hidden rounded-3xl p-2 sheen">
                  <div className="relative h-52 overflow-hidden rounded-[1.25rem]">
                    {doctor.photoUrl &&
                    !doctor.photoUrl.startsWith("/images/doctors/") ? (
                      <Image
                        src={doctor.photoUrl}
                        alt={`Dr ${doctor.firstName} ${doctor.lastName}`}
                        fill
                        className="object-cover"
                      />
                    ) : (
                      <div
                        aria-hidden
                        className="flex h-full items-center justify-center bg-[var(--primary-soft)] font-display text-4xl font-bold text-[var(--primary)]"
                      >
                        {doctor.firstName[0]}
                        {doctor.lastName[0]}
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-display font-display text-xl font-bold tracking-tight">
                      Dr {doctor.firstName} {doctor.lastName}
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {doctor.specialties.map((s) => (
                        <span
                          key={s.id}
                          className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]"
                        >
                          {pick(s, locale, "name")}
                        </span>
                      ))}
                    </div>
                    {(pick(doctor, locale, "bio") ?? "").length > 0 && (
                      <p className="mt-3 line-clamp-3 text-sm text-[var(--muted-foreground)]">
                        {pick(doctor, locale, "bio")}
                      </p>
                    )}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ------------------------------------------- hours / contact / CTA */}
        <section id="hours" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Reveal>
              <div className="surface-card h-full rounded-3xl p-8">
                <h2 className="text-2xl font-bold tracking-tight">
                  {t("common.openingHours")}
                </h2>
                <ul className="mt-5 space-y-2.5 text-sm">
                  {openingHours.map((h) => {
                    const dayNames = t.raw("common.dayNames") as string[];
                    const dayName = dayNames[h.dayOfWeek] ?? `#${h.dayOfWeek}`;
                    return (
                      <li
                        key={h.dayOfWeek}
                        className="flex items-center justify-between border-b border-[var(--border)] pb-2 last:border-0"
                      >
                        <span className="font-medium">{dayName}</span>
                        <span className="text-[var(--muted-foreground)]">
                          {h.isOpen && h.openMinute != null && h.closeMinute != null
                            ? t("common.openFrom", {
                                open: formatMinutes(h.openMinute),
                                close: formatMinutes(h.closeMinute),
                              })
                            : t("common.closed")}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <div className="surface-card flex h-full flex-col rounded-3xl p-8">
                <h2 className="text-2xl font-bold tracking-tight">
                  {t("landing.infoTitle")}
                </h2>
                <dl className="mt-5 space-y-3 text-sm">
                  {clinic?.address && (
                    <div>
                      <dt className="font-medium">{t("common.address")}</dt>
                      <dd className="text-[var(--muted-foreground)]">
                        {clinic.address}
                        {clinic.city ? `, ${clinic.city}` : ""}
                      </dd>
                    </div>
                  )}
                  {clinic?.phone && (
                    <div>
                      <dt className="font-medium">{t("common.phone")}</dt>
                      <dd dir="ltr" className="text-start text-[var(--muted-foreground)]">{clinic.phone}</dd>
                    </div>
                  )}
                  {clinic?.email && (
                    <div>
                      <dt className="font-medium">{t("common.email")}</dt>
                      <dd className="text-[var(--muted-foreground)]">{clinic.email}</dd>
                    </div>
                  )}
                </dl>
                <div className="mt-auto pt-6">
                  <Link
                    href="/book"
                    className="btn-primary inline-block w-full rounded-full px-6 py-3.5 text-center text-sm font-semibold"
                  >
                    {t("landing.bookCta")}
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* --------------------------------------------------- testimonials */}
        {testimonials.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <Reveal>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {t("landing.testimonialsTitle")}
              </h2>
            </Reveal>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {testimonials.map((tm, i) => (
                <Reveal key={tm.id} delay={i * 0.05}>
                  <figure className="surface-card lift h-full rounded-3xl p-7">
                    <div className="text-sm text-[var(--warning)]" aria-label={`${tm.rating}/5`}>
                      {"★".repeat(tm.rating)}
                      <span className="text-[var(--border)]">{"★".repeat(5 - tm.rating)}</span>
                    </div>
                    <blockquote className="mt-4 font-display text-base leading-relaxed font-medium">
                      “{locale === "fr" ? tm.quoteFr : tm.quoteEn}”
                    </blockquote>
                    <figcaption className="mt-4 text-sm font-medium">
                      {tm.authorName}
                      {tm.authorLocation && (
                        <span className="text-[var(--muted-foreground)]">
                          {" "}
                          — {tm.authorLocation}
                        </span>
                      )}
                    </figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          </section>
        )}

        {/* ------------------------------------------------------------ FAQ */}
        {faqs.length > 0 && (
          <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
            <Reveal>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {t("landing.faqTitle")}
              </h2>
            </Reveal>
            <div className="mt-8 space-y-3">
              {faqs.map((faq, i) => (
                <Reveal key={faq.id} delay={i * 0.04}>
                  <details className="surface-card group rounded-2xl px-6 py-4 transition-colors open:border-[var(--primary)]/40 open:bg-[var(--glass-strong)]">
                    <summary className="cursor-pointer list-none font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center justify-between gap-4">
                        {locale === "fr" ? faq.questionFr : faq.questionEn}
                        <span
                          aria-hidden
                          className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)] transition-transform group-open:rotate-45"
                        >
                          +
                        </span>
                      </span>
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--muted-foreground)]">
                      {locale === "fr" ? faq.answerFr : faq.answerEn}
                    </p>
                  </details>
                </Reveal>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter clinic={clinic} />
    </div>
  );
}
