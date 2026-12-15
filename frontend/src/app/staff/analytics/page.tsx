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
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">
        {t("title")}
      </h1>
      <AnalyticsPanel />
    </StaffShell>
  );
}
