"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { LanguageToggle } from "@/components/language-toggle";
import { NotificationsBell } from "@/components/notifications-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/lib/auth-client";

/**
 * Role-aware staff layout (spec §6): sidebar navigation filtered by the
 * staff permissions from /api/auth/me. Backend enforces the same rules —
 * this is UX, not security.
 */

interface NavItem {
  href: string;
  labelKey:
    | "overview"
    | "calendar"
    | "approvals"
    | "requests"
    | "waitlist"
    | "patients"
    | "audit"
    | "analytics"
    | "admin";
  /** Show when the user has ANY of these permissions (default: staff). */
  perms?: string[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/staff", labelKey: "overview" },
  { href: "/staff/calendar", labelKey: "calendar", perms: ["APPOINTMENTS_MANAGE"] },
  { href: "/staff/approvals", labelKey: "approvals", perms: ["APPOINTMENTS_MANAGE"] },
  { href: "/staff/requests", labelKey: "requests", perms: ["REQUESTS_MANAGE"] },
  { href: "/staff/waitlist", labelKey: "waitlist", perms: ["WAITLIST_MANAGE"] },
  { href: "/staff/patients", labelKey: "patients", perms: ["PATIENTS_MANAGE"] },
  { href: "/staff/audit", labelKey: "audit", perms: ["AUDIT_VIEW"] },
  { href: "/staff/analytics", labelKey: "analytics", perms: ["ANALYTICS_VIEW"] },
  {
    href: "/admin",
    labelKey: "admin",
    perms: [
      "SETTINGS_MANAGE",
      "STAFF_MANAGE",
      "ROLES_MANAGE",
      "DOCTORS_MANAGE",
      "SERVICES_MANAGE",
      "LANDING_MANAGE",
    ],
  },
];

export function StaffShell({ children }: { children: ReactNode }) {
  const t = useTranslations("staff");
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");
  const { user, loading, logout, hasPermission } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-[var(--muted-foreground)]">
          {tCommon("loading")}
        </p>
      </div>
    );
  }

  if (!user || user.type !== "STAFF" || !user.staff) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="surface-card rounded-3xl p-8 text-center">
          <p className="text-[var(--muted-foreground)]">{t("signInRequired")}</p>
          <Link
            href="/staff/login"
            className="mt-4 inline-flex items-center rounded-md bg-[var(--primary)] px-5 py-2 text-sm font-medium text-[var(--primary-foreground)]"
          >
            {tNav("staffLogin")}
          </Link>
        </div>
      </div>
    );
  }

  const visible = NAV_ITEMS.filter(
    (item) => !item.perms || item.perms.some((p) => hasPermission(p)),
  );

  // Sheet (mobile) nav keeps light styling; the desktop rail is ink.
  const navLinkClass = (active: boolean) =>
    `block rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
      active
        ? "bg-[var(--primary-soft)] text-[var(--primary)]"
        : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
    }`;
  const isActive = (item: NavItem) =>
    item.href === "/staff"
      ? pathname === "/staff"
      : pathname.startsWith(item.href);

  async function onLogout() {
    await logout();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen">
      {/* Ink rail — dark petrol sidebar with brass active marker (v4) */}
      <aside className="hidden w-60 shrink-0 flex-col bg-[var(--shell)] p-4 text-[var(--shell-foreground)] md:flex">
        <Link href="/staff" className="mb-6 flex items-center gap-2 px-2">
          <span className="font-display text-lg font-semibold tracking-tight text-white">
            Carevia
          </span>
          <span className="rounded-sm bg-[var(--brass)]/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--brass)]">
            staff
          </span>
        </Link>
        <nav className="flex-1 space-y-1">
          {visible.map((item) => {
            const active =
              item.href === "/staff"
                ? pathname === "/staff"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[var(--shell-active)] text-white shadow-[inset_2px_0_0_0_var(--brass)]"
                    : "text-[var(--shell-muted)] hover:bg-[var(--shell-active)] hover:text-white"
                }`}
              >
                {t(item.labelKey)}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 space-y-1 border-t border-[var(--shell-line)] px-2 pt-3 text-xs text-[var(--shell-muted)]">
          <p className="font-medium text-white">
            {user.firstName} {user.lastName}
          </p>
          <p>{user.staff.roleName}</p>
        </div>
      </aside>

      {/* main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--background)] px-4 py-3 sm:px-6">
          {/* mobile nav — sheet menu */}
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label={tCommon("menu")}
              onClick={() => setMenuOpen(true)}
            >
              <Menu aria-hidden />
            </Button>
            <SheetContent side="left" className="w-72 p-4">
              <SheetHeader>
                <SheetTitle className="text-left text-base font-semibold">
                  Carevia
                </SheetTitle>
              </SheetHeader>
              <nav className="mt-4 space-y-1" aria-label={tCommon("menu")}>
                {visible.map((item) => (
                  <SheetClose
                    key={item.href}
                    render={
                      <Link
                        href={item.href}
                        className={navLinkClass(isActive(item))}
                      />
                    }
                  >
                    {t(item.labelKey)}
                  </SheetClose>
                ))}
              </nav>
              <div className="mt-4 space-y-0.5 border-t border-[var(--border)] px-3 pt-3 text-xs text-[var(--muted-foreground)]">
                <p className="font-medium text-[var(--foreground)]">
                  {user.firstName} {user.lastName}
                </p>
                <p>{user.staff.roleName}</p>
              </div>
            </SheetContent>
          </Sheet>
          <div className="hidden text-sm font-medium text-[var(--muted-foreground)] md:block">
            {user.staff.roleName}
          </div>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <LanguageToggle />
            <ThemeToggle />
            <Button size="sm" variant="outline" onClick={onLogout}>
              {tCommon("logout")}
            </Button>
          </div>
        </header>
        <main className="rise flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
