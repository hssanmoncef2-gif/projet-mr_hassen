import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { WaitlistPanel } from "@/components/staff/waitlist-panel";
import { StaffShell } from "@/components/staff/staff-shell";

export const instant = false;

export const metadata: Metadata = { title: "Liste d'attente / Waitlist" };

export default async function WaitlistPage() {
  const t = await getTranslations("staff");
  return (
    <StaffShell>
      <h1 className="font-display mb-6 text-3xl font-bold tracking-tight sm:text-4xl">
        {t("waitlist")}
      </h1>
      <WaitlistPanel />
    </StaffShell>
  );
}
