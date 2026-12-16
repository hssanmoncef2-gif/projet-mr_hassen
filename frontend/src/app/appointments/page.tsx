import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PatientDashboard } from "@/components/appointments/patient-dashboard";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { apiGetSafe, type ClinicPublic } from "@/lib/content";

/** Cookie-based locale makes this a dynamic route. */
export const instant = false;

export const metadata: Metadata = { title: "Mes rendez-vous / Appointments" };

export default async function AppointmentsPage() {
  const t = await getTranslations("appointments");
  const clinic = await apiGetSafe<ClinicPublic>("/api/clinic/public");

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader clinicName={clinic?.clinicName} />
      <main className="rise mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl text-balance">
          {t("title")}
        </h1>
        <div className="mt-6">
          <PatientDashboard />
        </div>
      </main>
      <SiteFooter clinic={clinic} />
    </div>
  );
}