import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import {
  apiGetSafe,
  type ClinicPublic,
  type Doctor,
  type Service,
} from "@/lib/content";

/** Cookie-based locale + query params make this a dynamic route. */
export const instant = false;

export const metadata: Metadata = { title: "Prendre rendez-vous / Book" };

export default async function BookPage() {
  const t = await getTranslations("booking");
  const [clinic, services, doctors] = await Promise.all([
    apiGetSafe<ClinicPublic>("/api/clinic/public"),
    apiGetSafe<Service[]>("/api/services"),
    apiGetSafe<Doctor[]>("/api/doctors"),
  ]);

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader clinicName={clinic?.clinicName} />
      <main className="rise mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl text-balance">
          {t("title")}
        </h1>
        <div className="mt-6">
          {/* useSearchParams inside the wizard => Suspense boundary */}
          <Suspense fallback={<p className="text-sm text-[var(--muted-foreground)]">…</p>}>
            <BookingWizard services={services ?? []} doctors={doctors ?? []} />
          </Suspense>
        </div>
      </main>
      <SiteFooter clinic={clinic} />
    </div>
  );
}