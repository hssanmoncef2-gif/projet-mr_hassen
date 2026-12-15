import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Reveal } from "@/components/reveal";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import {
  apiGetSafe,
  doctorImage,
  formatMinutes,
  pick,
  specialtyImage,
  type ClinicPublic,
  type Doctor,
  type Faq,
  type Service,
  type Testimonial,
} from "@/lib/content";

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
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
            <Reveal>
              <p className="glass-panel inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[var(--primary)]">
                <span
                  aria-hidden
                  className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]"
                />
                {clinic?.clinicName ?? t("common.appName")}
              </p>
              <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                <span className="text-liquid-gradient">
                  {t("landing.heroTitle")}
                </span>
              </h1>
              <p className="mt-4 max-w-xl text-lg text-[var(--muted-foreground)]">
                {pick(
                  (clinic ?? {}) as Record<string, unknown>,
                  locale,
                  "intro",
                ) ?? t("landing.heroSubtitle")}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/book"
                  className="btn-liquid rounded-full px-6 py-3 text-sm font-semibold"
                >
                  {t("landing.bookCta")}
                </Link>
                <Link
                  href="/lookup"
                  className="glass-panel rounded-full px-6 py-3 text-sm font-semibold transition-colors hover:text-[var(--primary)]"
                >
                  {t("auth.checkStatus")}
                </Link>
              </div>
            </Reveal>
            <Reveal delay={0.15} className="relative">
              <div
                aria-hidden
                className="absolute -inset-8 -z-10 rounded-[3rem] opacity-80 blur-2xl"
                style={{ background: "var(--grad-soft)" }}
              />
              <div className="glass-panel overflow-hidden rounded-3xl p-2">
                <Image
                  src="/images/hero/clinic-hero.jpg"
                  alt={clinic?.clinicName ?? t("common.appName")}
                  width={1600}
                  height={900}
                  className="rounded-2xl object-cover"
                  priority
                />
              </div>
            </Reveal>
          </div>
        </section>

        {/* ------------------------------------------------------ services */}
        <section id="services" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <Reveal>
            <h2 className="text-3xl font-semibold tracking-tight">
              {t("landing.servicesTitle")}
            </h2>
            <p className="mt-2 text-[var(--muted-foreground)]">
              {t("landing.servicesSubtitle")}
            </p>
          </Reveal>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(services ?? []).map((service, i) => (
              <Reveal key={service.id} delay={i * 0.05}>
                <Link
                  href={`/book?service=${service.id}`}
                  className="glass-panel group block overflow-hidden rounded-2xl transition-transform hover:-translate-y-1"
                >
                  <div className="relative h-36 overflow-hidden">
                    <Image
                      src={service.imageUrl || specialtyImage(service.specialty.slug)}
                      alt=""
                      fill
                      className="object-cover transition-transform group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--primary)]">
                      {pick(service.specialty, locale, "name")}
                    </p>
                    <h3 className="mt-1 font-semibold">
                      {pick(service, locale, "name")}
                    </h3>
                    {(pick(service, locale, "description") ?? "").length > 0 && (
                      <p className="mt-2 line-clamp-2 text-sm text-[var(--muted-foreground)]">
                        {pick(service, locale, "description")}
                      </p>
                    )}
                    <div className="mt-3 flex items-center gap-2 text-xs">
                      <span className="rounded-full bg-[var(--secondary)] px-2.5 py-1 font-medium">
                        {t("landing.duration", { min: service.defaultDurationMin })}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 font-medium ${
                          service.autoConfirm
                            ? "bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed)]"
                            : "bg-[var(--status-pending-bg)] text-[var(--status-pending)]"
                        }`}
                      >
                        {service.autoConfirm
                          ? t("landing.autoConfirm")
                          : t("landing.approvalRequired")}
                      </span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}
            {(services ?? []).length === 0 && (
              <p className="text-[var(--muted-foreground)]">{t("common.noResults")}</p>
            )}
          </div>
        </section>

        {/* ------------------------------------------------------- doctors */}
        <section id="doctors" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <Reveal>
            <h2 className="text-3xl font-semibold tracking-tight">
              {t("landing.doctorsTitle")}
            </h2>
            <p className="mt-2 text-[var(--muted-foreground)]">
              {t("landing.doctorsSubtitle")}
            </p>
          </Reveal>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(doctors ?? []).map((doctor, i) => (
              <Reveal key={doctor.id} delay={i * 0.05}>
                <div className="glass-panel overflow-hidden rounded-2xl">
                  <div className="relative h-52 overflow-hidden">
                    <Image
                      src={doctorImage(doctor.photoUrl, i)}
                      alt={`Dr ${doctor.firstName} ${doctor.lastName}`}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="p-5">
                    <h3 className="font-semibold">
                      Dr {doctor.firstName} {doctor.lastName}
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {doctor.specialties.map((s) => (
                        <span
                          key={s.id}
                          className="rounded-full bg-[var(--secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--secondary-foreground)]"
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
              <div className="glass-panel h-full rounded-2xl p-7">
                <h2 className="text-2xl font-semibold tracking-tight">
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
              <div className="glass-panel flex h-full flex-col rounded-2xl p-7">
                <h2 className="text-2xl font-semibold tracking-tight">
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
                      <dd className="text-[var(--muted-foreground)]">{clinic.phone}</dd>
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
                    className="inline-block w-full rounded-full bg-[var(--primary)] px-6 py-3 text-center text-sm font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90"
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
              <h2 className="text-3xl font-semibold tracking-tight">
                {t("landing.testimonialsTitle")}
              </h2>
            </Reveal>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {testimonials.map((tm, i) => (
                <Reveal key={tm.id} delay={i * 0.05}>
                  <figure className="glass-panel h-full rounded-2xl p-6">
                    <div className="text-sm text-amber-500" aria-label={`${tm.rating}/5`}>
                      {"★".repeat(tm.rating)}
                      <span className="text-[var(--border)]">{"★".repeat(5 - tm.rating)}</span>
                    </div>
                    <blockquote className="mt-3 text-sm leading-relaxed">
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
              <h2 className="text-3xl font-semibold tracking-tight">
                {t("landing.faqTitle")}
              </h2>
            </Reveal>
            <div className="mt-8 space-y-3">
              {faqs.map((faq, i) => (
                <Reveal key={faq.id} delay={i * 0.04}>
                  <details className="glass-panel group rounded-2xl px-6 py-4">
                    <summary className="cursor-pointer list-none font-medium marker:content-none [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center justify-between gap-4">
                        {locale === "fr" ? faq.questionFr : faq.questionEn}
                        <span
                          aria-hidden
                          className="text-[var(--muted-foreground)] transition-transform group-open:rotate-45"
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