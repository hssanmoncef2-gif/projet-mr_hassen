import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { StaffShell } from "@/components/staff/staff-shell";
import { apiGetSafe, type Doctor, type Specialty } from "@/lib/content";

export const instant = false;

export const metadata: Metadata = { title: "Administration" };

export default async function AdminPage() {
  const t = await getTranslations("admin");
  const [doctors, specialties] = await Promise.all([
    apiGetSafe<Doctor[]>("/api/doctors"),
    apiGetSafe<Specialty[]>("/api/specialties"),
  ]);

  return (
    <StaffShell>
      <h1 className="font-display mb-6 text-3xl font-bold tracking-tight sm:text-4xl">
        {t("clinic")}
      </h1>
      <AdminTabs doctors={doctors ?? []} specialties={specialties ?? []} />
    </StaffShell>
  );
}