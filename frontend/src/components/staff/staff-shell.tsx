"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  Hourglass,
  Inbox,
  LayoutDashboard,
  Menu,
  ScrollText,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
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

/** Visual only: one icon per nav entry (v5). Not part of any contract. */
const NAV_ICONS: Record<NavItem["labelKey"], LucideIcon> = {
  overview: LayoutDashboard,
  calendar: CalendarDays,
  approvals: ClipboardCheck,
  requests: Inbox,
  waitlist: Hourglass,
  patients: Users,
  audit: ScrollText,
  analytics: BarChart3,
  admin: Settings,
};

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
        <div className="flex items-center gap-3 text-sm text-[var(--muted-foreground)]" role="status">
          <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--primary)]" />
          {tCommon("loading")}
        </div>
      </div>
    );
  }

  if (!user || user.type !== "STAFF" || !user.staff) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="surface-raised rise max-w-sm rounded-3xl p-10 text-center">
          <p className="text-[var(--muted-foreground)]">{t("signInRequired")}</p>
          <Link
            href="/staff/login"
            className="btn-primary mt-5 inline-flex items-center rounded-full px-6 py-2.5 text-sm font-semibold"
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
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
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
      {/* Light rail (v5 "Lumen") — white sidebar, pill active state, coral dot */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-e border-[var(--glass-edge)] bg-[var(--glass)] p-4 backdrop-blur-2xl text-[var(--shell-foreground)] md:flex">
        <Link href="/staff" className="mb-7 flex items-center gap-2.5 px-2 pt-1">
          <span className="font-display text-xl font-bold tracking-tight">
            Carevia
          </span>
          <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
            staff
          </span>
        </Link>
        <nav className="flex-1 space-y-1 overflow-y-auto">
          {visible.map((item) => {
            const active =
              item.href === "/staff"
                ? pathname === "/staff"
                : pathname.startsWith(item.href);
            const Icon = NAV_ICONS[item.labelKey];
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-200 hover:translate-x-0.5 ${
                  active
                    ? "bg-[var(--shell-active)] text-[var(--primary)]"
                    : "text-[var(--shell-muted)] hover:bg-[var(--muted)] hover:text-[var(--shell-foreground)]"
                }`}
              >
                <Icon className="size-[18px] shrink-0" aria-hidden />
                <span className="flex-1">{t(item.labelKey)}</span>
                {active && (
                  <span aria-hidden className="size-1.5 rounded-full bg-[var(--brass)]" />
                )}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[var(--shell-line)] bg-[var(--surface-2)] p-3 text-xs text-[var(--shell-muted)]">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--primary)] text-xs font-bold text-[var(--primary-foreground)]"
          >
            {user.firstName?.[0]}
            {user.lastName?.[0]}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[var(--shell-foreground)]">
              {user.firstName} {user.lastName}
            </p>
            <p className="truncate">{user.staff.roleName}</p>
          </div>
        </div>
      </aside>

      {/* main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-bar sticky top-3 z-30 mx-3 mt-3 flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 sm:mx-6 sm:px-5">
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
                <SheetTitle className="text-start font-display text-lg font-bold">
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
                    {(() => {
                      const Icon = NAV_ICONS[item.labelKey];
                      return <Icon className="size-[18px] shrink-0" aria-hidden />;
                    })()}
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
          <div className="hidden items-center gap-2 text-sm font-semibold text-[var(--muted-foreground)] md:flex">
            <span aria-hidden className="size-2 rounded-full bg-[var(--success)]" />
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
        <main className="rise mx-auto w-full max-w-[1400px] flex-1 px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
