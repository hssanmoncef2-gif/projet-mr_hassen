"use client";

import { useTranslations } from "next-intl";
import { StaffCalendar } from "@/components/staff/staff-calendar";
import { useAuth } from "@/lib/auth-client";

/**
 * Doctor dashboard calendar (spec §10/§26): own appointments only, filtered
 * by the doctorId from the staff session.
 */
export function DoctorCalendarWrapper() {
  const tCommon = useTranslations("common");
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
    );
  }
  const doctorId = user?.staff?.doctorId;
  if (!doctorId) {
    return (
      <p className="text-sm text-[var(--muted-foreground)]">
        {tCommon("noResults")}
      </p>
    );
  }
  return <StaffCalendar doctors={[]} lockedDoctorId={doctorId} />;
}