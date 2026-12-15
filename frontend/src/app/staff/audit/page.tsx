import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuditPanel } from "@/components/staff/audit-panel";
import { StaffShell } from "@/components/staff/staff-shell";

export const instant = false;

export const metadata: Metadata = { title: "Journal d'audit / Audit" };

export default async function AuditPage() {
  const t = await getTranslations("staff");
  return (
    <StaffShell>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">
        {t("audit")}
      </h1>
      <AuditPanel />
    </StaffShell>
  );
}
