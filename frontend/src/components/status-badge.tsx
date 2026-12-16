import { useTranslations } from "next-intl";

/**
 * Appointment status badge (spec §11): clear status colors and labels
 * throughout the application. Colors come from CSS variables defined in
 * globals.css (light + dark variants).
 */
const STATUS_META: Record<
  string,
  { fg: string; bg: string; key: string }
> = {
  PENDING: {
    fg: "var(--status-pending)",
    bg: "var(--status-pending-bg)",
    key: "pending",
  },
  CONFIRMED: {
    fg: "var(--status-confirmed)",
    bg: "var(--status-confirmed-bg)",
    key: "confirmed",
  },
  COMPLETED: {
    fg: "var(--status-completed)",
    bg: "var(--status-completed-bg)",
    key: "completed",
  },
  CANCELLED: {
    fg: "var(--status-cancelled)",
    bg: "var(--status-cancelled-bg)",
    key: "cancelled",
  },
  REJECTED: {
    fg: "var(--status-rejected)",
    bg: "var(--status-rejected-bg)",
    key: "rejected",
  },
  NO_SHOW: {
    fg: "var(--status-noshow)",
    bg: "var(--status-noshow-bg)",
    key: "noShow",
  },
  // Waitlist / booking-request statuses (spec §13–14)
  WAITING: {
    fg: "var(--foreground)",
    bg: "var(--muted)",
    key: "waiting",
  },
  OPEN: {
    fg: "var(--foreground)",
    bg: "var(--muted)",
    key: "open",
  },
  OFFERED: {
    fg: "var(--status-confirmed)",
    bg: "var(--status-confirmed-bg)",
    key: "offered",
  },
  FULFILLED: {
    fg: "var(--status-completed)",
    bg: "var(--status-completed-bg)",
    key: "fulfilled",
  },
  CLOSED: {
    fg: "var(--status-cancelled)",
    bg: "var(--status-cancelled-bg)",
    key: "closed",
  },
};

export function StatusBadge({
  status,
  className = "",
}: {
  status: string;
  className?: string;
}) {
  const t = useTranslations("status");
  const meta = STATUS_META[status];
  if (!meta) {
    return <span className={className}>{status}</span>;
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}
      style={{ color: meta.fg, backgroundColor: meta.bg }}
    >
      <span
        aria-hidden
        className="size-1.5 rounded-full"
        style={{ backgroundColor: meta.fg }}
      />
      {t(meta.key)}
    </span>
  );
}

/** Solid color used by calendar events for the same status. */
export function statusColor(status: string): string {
  const meta = STATUS_META[status];
  return meta ? meta.fg : "var(--muted-foreground)";
}