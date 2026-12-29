"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import "./workspace.css";
import { Brand } from "@/components/brand";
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
  LogOut,
  ChevronRight,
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
import { authHeaders, useAuth } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api";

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
  {
    href: "/staff/calendar",
    labelKey: "calendar",
    perms: ["APPOINTMENTS_MANAGE"],
  },
  {
    href: "/staff/approvals",
    labelKey: "approvals",
    perms: ["APPOINTMENTS_MANAGE"],
  },
  { href: "/staff/requests", labelKey: "requests", perms: ["REQUESTS_MANAGE"] },
  { href: "/staff/waitlist", labelKey: "waitlist", perms: ["WAITLIST_MANAGE"] },
  { href: "/staff/patients", labelKey: "patients", perms: ["PATIENTS_MANAGE"] },
  { href: "/staff/audit", labelKey: "audit", perms: ["AUDIT_VIEW"] },
  {
    href: "/staff/analytics",
    labelKey: "analytics",
    perms: ["ANALYTICS_VIEW"],
  },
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
  const [pendingCount, setPendingCount] = useState(0);
  const [requestCount, setRequestCount] = useState(0);
  const reduced = useReducedMotion();

  const doctorId = user?.staff?.doctorId;
  const canViewApprovals = !loading && user?.type === "STAFF" && hasPermission("APPOINTMENTS_MANAGE");
  const canViewRequests = !loading && user?.type === "STAFF" && hasPermission("REQUESTS_MANAGE");

  useEffect(() => {
    if (!canViewApprovals && !canViewRequests) return;
    let cancelled = false;
    const refreshCounts = async () => {
      if (document.visibilityState !== "visible") return;
      const queries: Promise<void>[] = [];
      if (canViewApprovals) {
        const doctorFilter = doctorId ? `&doctorId=${encodeURIComponent(doctorId)}` : "";
        queries.push(apiFetch<{ total: number }>(
          `/api/appointments?status=PENDING&pageSize=1${doctorFilter}`,
          { headers: authHeaders() },
        ).then((result) => { if (!cancelled) setPendingCount(result.total); }));
      }
      if (canViewRequests) {
        queries.push(apiFetch<unknown[]>("/api/booking-requests?status=OPEN", {
          headers: authHeaders(),
        }).then((result) => { if (!cancelled) setRequestCount(result.length); }));
      }
      await Promise.allSettled(queries);
    };
    void refreshCounts();
    const timer = window.setInterval(refreshCounts, 30_000);
    window.addEventListener("focus", refreshCounts);
    document.addEventListener("visibilitychange", refreshCounts);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshCounts);
      document.removeEventListener("visibilitychange", refreshCounts);
    };
  }, [canViewApprovals, canViewRequests, doctorId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div
          className="flex items-center gap-3 text-sm text-[var(--muted-foreground)]"
          role="status"
        >
          <span
            aria-hidden
            className="size-4 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--primary)]"
          />
          {tCommon("loading")}
        </div>
      </div>
    );
  }

  if (!user || user.type !== "STAFF" || !user.staff) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="surface-raised rise max-w-sm rounded-3xl p-10 text-center">
          <p className="text-[var(--muted-foreground)]">
            {t("signInRequired")}
          </p>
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
  ).map((item) =>
    item.labelKey === "calendar" && user.staff?.doctorId
      ? { ...item, href: "/doctor" }
      : item,
  );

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
  const itemLabel = (item: NavItem) =>
    item.labelKey === "calendar" && doctorId ? t("mySchedule") : t(item.labelKey);
  const badgeFor = (item: NavItem) =>
    item.labelKey === "approvals" ? pendingCount : item.labelKey === "requests" ? requestCount : 0;

  async function onLogout() {
    await logout();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="workspace flex min-h-screen">
      <aside className="staff-rail sticky top-0 hidden h-screen w-60 shrink-0 flex-col md:flex">
        <Link href="/staff" className="rail-brand">
          <Brand />
          <span>Carevia</span>
        </Link>
        <nav className="flex-1 overflow-y-auto" aria-label={tCommon("menu")}>
          {visible.map((item) => {
            const active = isActive(item);
            const Icon = NAV_ICONS[item.labelKey];
            const count = badgeFor(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
              >
                <Icon aria-hidden />
                <span>{itemLabel(item)}</span>
                {count > 0 && <span className="nav-badge">{count > 99 ? "99+" : count}</span>}
                {active && <ChevronRight aria-hidden className="rail-arrow" />}
              </Link>
            );
          })}
        </nav>
        <div className="rail-user">
          <span aria-hidden>
            {user.firstName?.[0]}
            {user.lastName?.[0]}
          </span>
          <div className="min-w-0">
            <p className="truncate">
              {user.firstName} {user.lastName}
            </p>
            <small>{user.staff.roleName}</small>
          </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="workspace-top sticky top-0 z-30 flex items-center justify-between">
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
                      return (
                        <Icon className="size-[18px] shrink-0" aria-hidden />
                      );
                    })()}
                    {itemLabel(item)}
                    {badgeFor(item) > 0 && <span className="nav-badge">{badgeFor(item) > 99 ? "99+" : badgeFor(item)}</span>}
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
          <div className="workspace-location hidden md:flex">
            {tNav("staffLogin")} <ChevronRight size={14} />
            <strong>{visible.find(isActive) ? itemLabel(visible.find(isActive)!) : t("overview")}</strong>
          </div>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <LanguageToggle />
            <ThemeToggle />
            <Button
              size="sm"
              variant="ghost"
              onClick={onLogout}
              title={tCommon("logout")}
              aria-label={tCommon("logout")}
            >
              <LogOut size={16} />
              <span>{tCommon("logout")}</span>
            </Button>
          </div>
        </header>
        <motion.main
          key={pathname}
          className="workspace-content"
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}
