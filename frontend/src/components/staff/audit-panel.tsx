"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";

/** Audit trail viewer (spec §11/§15): paginated staff action log. */

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorLabel: string | null;
  actor: { firstName: string; lastName: string; email: string } | null;
  createdAt: string;
  details: unknown;
}

const PAGE_SIZE = 50;

function fmtWhen(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("fr-FR")} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

export function AuditPanel() {
  const tOps = useTranslations("ops");
  const tStaff = useTranslations("staff");
  const tCommon = useTranslations("common");
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const load = useCallback((p: number) => {
    return apiFetch<{ items: AuditRow[]; total: number }>(
      `/api/audit-logs?page=${p}&pageSize=${PAGE_SIZE}`,
      { headers: authHeaders() },
    ).then((res) => {
      setRows(res.items);
      setTotal(res.total);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    load(page).catch(() => {
      if (!cancelled) setRows([]);
    });
    return () => {
      cancelled = true;
    };
  }, [page, load]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className="surface-card rounded-3xl p-6">
      <h2 className="font-display text-xl font-bold tracking-tight">{tStaff("audit")}</h2>
      {rows === null ? (
        <p className="mt-3 text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--muted-foreground)]">{tCommon("noResults")}</p>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)]">
                  <th className="p-2 font-medium">{tOps("when")}</th>
                  <th className="p-2 font-medium">{tOps("actor")}</th>
                  <th className="p-2 font-medium">{tOps("action")}</th>
                  <th className="p-2 font-medium">{tOps("entity")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-[var(--border)]/50">
                    <td className="whitespace-nowrap p-2 text-[var(--muted-foreground)]">
                      {fmtWhen(r.createdAt)}
                    </td>
                    <td className="p-2">
                      {r.actor
                        ? `${r.actor.firstName} ${r.actor.lastName}`
                        : (r.actorLabel ?? "—")}
                    </td>
                    <td className="p-2 font-mono text-xs">{r.action}</td>
                    <td className="p-2 text-xs text-[var(--muted-foreground)]">
                      {r.entityType}
                      {r.entityId ? ` · ${r.entityId.slice(0, 8)}…` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-[var(--muted-foreground)]">
              {tOps("pageOf", { page })} / {pages}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                {tCommon("back")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= pages}
                onClick={() => setPage((p) => p + 1)}
              >
                {tCommon("next")}
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}