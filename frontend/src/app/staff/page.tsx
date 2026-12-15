import type { Metadata } from "next";
import { StaffHome } from "@/components/staff/staff-home";
import { StaffShell } from "@/components/staff/staff-shell";

export const instant = false;

export const metadata: Metadata = { title: "Espace personnel / Staff" };

export default function StaffPage() {
  return (
    <StaffShell>
      <StaffHome />
    </StaffShell>
  );
}