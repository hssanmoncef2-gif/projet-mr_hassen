"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { authHeaders, useAuth } from "@/lib/auth-client";

/**
 * In-app notification bell (spec §18) for signed-in users (patients and
 * staff). Guests receive email only. Refreshes when the panel opens.
 */

interface Notification {
  id: string;
  type: string;
  readAt: string | null;
  createdAt: string;
  data: Record<string, unknown>;
}

const TYPE_KEYS: Record<string, string> = {
  "appointment.confirmed": "confirmed",
  "appointment.pending": "pending",
  "appointment.changed": "changed",
  "appointment.rescheduled": "rescheduled",
  "appointment.cancelled": "cancelled",
  "appointment.rejected": "rejected",
  "appointment.completed": "completed",
  "appointment.no_show": "noShow",
  "appointment.reminder": "reminder",
  "waitlist.slot_available": "waitlistSlot",
  "booking_request.update": "requestUpdate",
  "booking_request.new": "newRequest",
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "…";
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}j`;
}

export function NotificationsBell() {
  const t = useTranslations("notifications");
  const { user } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  const reload = useCallback(() => {
    return apiFetch<{ items: Notification[]; unread: number }>(
      "/api/notifications?pageSize=10",
      { headers: authHeaders() },
    ).then((res) => {
      setItems(res.items);
      setUnread(res.unread);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    reload().catch(() => {
      if (!cancelled) setItems([]);
    });
    return () => {
      cancelled = true;
    };
  }, [user, reload]);

  useEffect(() => {
    if (!user) return;
    const refresh = () => {
      if (document.visibilityState === "visible") reload().catch(() => undefined);
    };
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [user, reload]);

  if (!user) return null;

  async function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next) await reload().catch(() => undefined);
  }

  async function markRead(id: string) {
    await apiFetch(`/api/notifications/${id}/read`, {
      method: "PATCH",
      headers: authHeaders(),
    }).catch(() => undefined);
    await reload().catch(() => undefined);
  }

  async function markAllRead() {
    await apiFetch("/api/notifications/read-all", {
      method: "POST",
      headers: authHeaders(),
    }).catch(() => undefined);
    await reload().catch(() => undefined);
  }

  async function openNotification(notification: Notification) {
    if (!notification.readAt) await markRead(notification.id);
    if (notification.type === "booking_request.new" && user?.type === "STAFF") {
      setOpen(false);
      router.push("/staff/requests");
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={t("title")}
        aria-expanded={open}
        className="surface-card relative inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--foreground)] transition-colors hover:text-[var(--primary)]"
      >
        <Bell size={15} aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-xl bg-[var(--destructive)] px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* click-away layer */}
          <button
            type="button"
            aria-hidden
            tabIndex={-1}
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="surface-card absolute end-0 z-50 mt-2 w-80 rounded-2xl p-3 shadow-lg">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">{t("title")}</p>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-xs text-[var(--primary)] hover:underline"
                >
                  {t("markAllRead")}
                </button>
              )}
            </div>
            {items.length === 0 ? (
              <p className="py-4 text-center text-sm text-[var(--muted-foreground)]">
                {t("empty")}
              </p>
            ) : (
              <ul className="max-h-80 space-y-1 overflow-y-auto">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => openNotification(n)}
                      className={`w-full rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--muted)] ${
                        n.readAt ? "opacity-60" : ""
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-medium">
                          {t((TYPE_KEYS[n.type] ?? "changed") as never)}
                        </span>
                        <span className="shrink-0 text-xs text-[var(--muted-foreground)]">
                          {timeAgo(n.createdAt)}
                        </span>
                      </span>
                      {typeof n.data?.reference === "string" && (
                        <span className="mt-0.5 block font-mono text-xs text-[var(--muted-foreground)]">
                          {n.data.reference}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
