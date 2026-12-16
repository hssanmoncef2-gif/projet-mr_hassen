import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AnalyticsPanel } from "@/components/staff/analytics-panel";
import { StaffShell } from "@/components/staff/staff-shell";

export const instant = false;

export const metadata: Metadata = { title: "Statistiques / Analytics" };

export default async function AnalyticsPage() {
  const t = await getTranslations("analytics");
  return (
    <StaffShell>
      <h1 className="font-display mb-6 text-3xl font-bold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <AnalyticsPanel />
    </StaffShell>
  );
}
