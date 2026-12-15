import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const instant = false;

export const metadata: Metadata = { title: "admin" };

export default function Page() {
  return <ComingSoon area="admin" />;
}
