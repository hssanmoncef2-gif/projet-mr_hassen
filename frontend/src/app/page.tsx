import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Baby,
  Clock3,
  HeartPulse,
  Mail,
  MapPin,
  Phone,
  Plus,
  Stethoscope,
  CalendarDays,
  ArrowDown,
  Smile,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { QuickBook } from "@/components/quick-book";
import { Reveal } from "@/components/reveal";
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
import "./landing-redesign.css";

const ICONS: Record<string, typeof Stethoscope> = {
  cardiology: HeartPulse,
  dentistry: Smile,
  pediatrics: Baby,
};

export const instant = false;

export default async function LandingPage() {
  const locale = (await getLocale()) === "en" ? "en" : "fr";
  const t = await getTranslations();
  const [clinic, services, doctors, landing] = await Promise.all([
    apiGetSafe<
      ClinicPublic & {
        openingHours?: Array<{
          dayOfWeek: number;
          isOpen: boolean;
          openMinute?: number | null;
          closeMinute?: number | null;
        }>;
      }
    >("/api/clinic/public"),
    apiGetSafe<Service[]>("/api/services"),
    apiGetSafe<Doctor[]>("/api/doctors"),
    apiGetSafe<{ testimonials: Testimonial[]; faqs: Faq[] }>("/api/landing"),
  ]);

  const allServices = services ?? [];
  const allDoctors = doctors ?? [];
  const testimonials = landing?.testimonials ?? [];
  const faqs = landing?.faqs ?? [];
  const hours = [...(clinic?.openingHours ?? [])].sort((a, b) =>
    a.dayOfWeek === 0 ? 1 : b.dayOfWeek === 0 ? -1 : a.dayOfWeek - b.dayOfWeek,
  );
  const today = new Date().getDay();
  const [headline, accent] = t("landing.heroTitle").split(", ");

  return (
    <div className="carevia-redesign">
      <SiteHeader clinicName={clinic?.clinicName} />
      <main>
        <section className="cv-hero">
          <div className="cv-photo">
            <Image
              src="/images/hero/consultation.webp"
              alt=""
              fill
              priority
              sizes="100vw"
            />
          </div>
          <div className="cv-hero-copy">
            <h1>
              <span>{headline},</span>
              <em>{accent}</em>
            </h1>
            <p>{t("landing.heroSubtitle")}</p>
            <div className="cv-actions">
              <Link href="/book" className="btn-primary cv-button">
                <CalendarDays size={20} />
                {t("common.bookNow")}
                <ArrowUpRight size={18} />
              </Link>
              <Link href="/login" className="cv-text-link">
                {t("auth.patientLogin")}
                <ArrowUpRight size={17} />
              </Link>
              <Link href="/lookup" className="cv-text-link">
                {t("auth.checkStatus")}
                <ArrowUpRight size={17} />
              </Link>
            </div>
          </div>
          <a
            className="cv-discover"
            href="#services"
            aria-label={t("landing.scrollCue")}
          >
            <ArrowDown size={20} />
          </a>
        </section>

        {allServices.length > 0 && (
          <QuickBook services={allServices} doctors={allDoctors} />
        )}

        <section id="services" className="cv-section cv-services">
          <Reveal className="cv-section-intro">
            <div>
              <h2>{t("landing.servicesTitle")}</h2>
              <p>{t("landing.servicesSubtitle")}</p>
            </div>
            <Link
              href="/book"
              className="cv-round-link"
              aria-label={t("landing.bookCta")}
            >
              <ArrowUpRight />
            </Link>
          </Reveal>
          {allServices.length ? (
            <div className="cv-service-grid">
              {allServices.map((service, i) => {
                const Icon = ICONS[service.specialty.slug] ?? Stethoscope;
                return (
                  <Reveal key={service.id} delay={i * 0.045}>
                    <Link
                      href={`/book?service=${service.id}`}
                      className={`cv-service-card ${i === 0 ? "cv-service-featured" : ""}`}
                    >
                      <div className="cv-service-art">
                        {service.imageUrl &&
                        !service.imageUrl.startsWith("/images/services/") ? (
                          <Image
                            src={service.imageUrl}
                            alt=""
                            fill
                            className="object-cover"
                          />
                        ) : (
                          <Icon size={i === 0 ? 58 : 36} strokeWidth={1.2} />
                        )}

                        <span className="cv-service-arrow">
                          <ArrowUpRight size={19} />
                        </span>
                      </div>
                      <div className="cv-service-info">
                        <div>
                          <h3>{pick(service, locale, "name")}</h3>
                          <span>{pick(service.specialty, locale, "name")}</span>
                        </div>
                        <p>{pick(service, locale, "description")}</p>
                        <div className="cv-service-meta">
                          <span>
                            <Clock3 size={14} />
                            {t("landing.duration", {
                              min: service.defaultDurationMin,
                            })}
                          </span>
                          <span
                            className={
                              service.autoConfirm
                                ? "cv-status-ok"
                                : "cv-status-wait"
                            }
                          >
                            {service.autoConfirm
                              ? t("landing.autoConfirm")
                              : t("landing.approvalRequired")}
                          </span>
                        </div>
                      </div>
                    </Link>
                  </Reveal>
                );
              })}
            </div>
          ) : (
            <p>{t("common.noResults")}</p>
          )}
        </section>

        <section id="doctors" className="cv-doctors-section">
          <div className="cv-section cv-doctors-inner">
            <Reveal className="cv-section-intro cv-light-intro">
              <div>
                <h2>{t("landing.doctorsTitle")}</h2>
                <p>{t("landing.doctorsSubtitle")}</p>
              </div>
            </Reveal>
            <div className="cv-doctor-grid">
              {allDoctors.map((doctor, i) => (
                <Reveal key={doctor.id} delay={i * 0.05}>
                  <article className="cv-doctor-card">
                    <div className="cv-doctor-photo">
                      {doctor.photoUrl &&
                      !doctor.photoUrl.startsWith("/images/doctors/") ? (
                        <Image
                          src={doctor.photoUrl}
                          alt={`Dr ${doctor.firstName} ${doctor.lastName}`}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <span>
                          {doctor.firstName[0]}
                          {doctor.lastName[0]}
                        </span>
                      )}
                    </div>
                    <div className="cv-doctor-details">
                      <h3>
                        Dr {doctor.firstName} {doctor.lastName}
                      </h3>
                      <div className="cv-specialties">
                        {doctor.specialties.map((s) => (
                          <span key={s.id}>{pick(s, locale, "name")}</span>
                        ))}
                      </div>
                      {pick(doctor, locale, "bio") && (
                        <p>{pick(doctor, locale, "bio")}</p>
                      )}
                    </div>
                    <Link
                      className="doctor-link"
                      href={`/book?doctor=${doctor.id}`}
                    >
                      {t("common.bookNow")} <ArrowUpRight size={16} />
                    </Link>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="cv-section cv-practical">
          <Reveal className="cv-section-intro">
            <div>
              <h2>{t("landing.infoTitle")}</h2>
              <p>{t("landing.infoSubtitle")}</p>
            </div>
          </Reveal>
          <div className="cv-practical-grid">
            <div id="hours" className="cv-hours-card">
              <div className="cv-card-heading">
                <span className="cv-icon-disc">
                  <Clock3 />
                </span>
                <h3>{t("common.openingHours")}</h3>
              </div>
              <ul>
                {hours.map((h) => {
                  const dayNames = t.raw("common.dayNames") as string[];
                  const isToday = h.dayOfWeek === today;
                  return (
                    <li key={h.dayOfWeek} className={isToday ? "is-today" : ""}>
                      <span>
                        {dayNames[h.dayOfWeek] ?? `#${h.dayOfWeek}`}
                        {isToday && <em>{t("common.today")}</em>}
                      </span>
                      <b>
                        {h.isOpen &&
                        h.openMinute != null &&
                        h.closeMinute != null
                          ? t("common.openFrom", {
                              open: formatMinutes(h.openMinute),
                              close: formatMinutes(h.closeMinute),
                            })
                          : t("common.closed")}
                      </b>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="cv-contact-card">
              <span className="cv-icon-disc">
                <MapPin />
              </span>
              <h3>{t("landing.infoTitle")}</h3>
              {clinic?.address && (
                <p>
                  <MapPin size={16} />
                  {clinic.address}
                  {clinic.city ? `, ${clinic.city}` : ""}
                </p>
              )}
              {clinic?.phone && (
                <p>
                  <Phone size={16} />
                  <bdi>{clinic.phone}</bdi>
                </p>
              )}
              {clinic?.email && (
                <p>
                  <Mail size={16} />
                  {clinic.email}
                </p>
              )}
              <Link href="/book" className="cv-button btn-primary">
                {t("landing.bookCta")} <ArrowUpRight size={17} />
              </Link>
            </div>
          </div>
        </section>

        {testimonials.length > 0 && (
          <section className="cv-testimonials">
            <div className="cv-section">
              <Reveal className="cv-section-intro">
                <div>
                  <h2>{t("landing.testimonialsTitle")}</h2>
                </div>
              </Reveal>
              <div className="cv-quote-grid">
                {testimonials.map((tm, i) => (
                  <Reveal key={tm.id} delay={i * 0.05}>
                    <figure className="cv-quote-card">
                      <div className="cv-stars" aria-label={`${tm.rating}/5`}>
                        {"★".repeat(tm.rating)}
                        <span>{"★".repeat(5 - tm.rating)}</span>
                      </div>
                      <blockquote>
                        “{locale === "fr" ? tm.quoteFr : tm.quoteEn}”
                      </blockquote>
                      <figcaption>
                        <b>{tm.authorName}</b>
                        {tm.authorLocation && (
                          <span> · {tm.authorLocation}</span>
                        )}
                      </figcaption>
                    </figure>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        )}

        {faqs.length > 0 && (
          <section id="faq" className="cv-section cv-faq">
            <Reveal className="cv-section-intro">
              <div>
                <h2>{t("landing.faqTitle")}</h2>
              </div>
            </Reveal>
            <div className="cv-faq-list">
              {faqs.map((faq) => (
                <Reveal key={faq.id}>
                  <details>
                    <summary>
                      <b>{locale === "fr" ? faq.questionFr : faq.questionEn}</b>
                      <Plus size={20} />
                    </summary>
                    <p>{locale === "fr" ? faq.answerFr : faq.answerEn}</p>
                  </details>
                </Reveal>
              ))}
            </div>
          </section>
        )}

        <section className="cv-final-cta">
          <div className="cv-final-glow" aria-hidden />
          <Reveal>
            <span className="cv-eyebrow">{t("common.appName")}</span>
            <h2>{t("landing.ctaTitle")}</h2>
            <p>{t("landing.ctaSubtitle")}</p>
            <div className="cv-actions">
              <Link href="/book" className="cv-button btn-primary">
                {t("landing.bookCta")} <ArrowUpRight size={17} />
              </Link>
              <Link href="/lookup" className="cv-text-link">
                {t("auth.checkStatus")} <ArrowUpRight size={16} />
              </Link>
            </div>
          </Reveal>
        </section>
      </main>
      <SiteFooter clinic={clinic} />
    </div>
  );
}
