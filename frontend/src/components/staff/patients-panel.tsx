"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";

/**
 * Patient management (spec §15/§17): search, detail with recent
 * appointments, contact editing, patient creation. Synthetic data only.
 */

interface PatientRow {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  dateOfBirth: string | null;
  isActive: boolean;
  language: string;
}

interface PatientDetail extends PatientRow {
  appointments: Array<{
    id: string;
    reference: string;
    startsAt: string;
    status: string;
    doctor: { firstName: string; lastName: string };
    service: { nameFr: string; nameEn: string };
  }>;
}

function fmtDay(iso: string, locale: "fr" | "en"): string {
  return new Date(iso).toLocaleDateString(
    locale === "en" ? "en-GB" : "fr-FR",
    { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
  );
}

export function PatientsPanel() {
  const tOps = useTranslations("ops");
  const tCommon = useTranslations("common");
  const tApp = useTranslations("appointments");
  const tB = useTranslations("booking");
  const locale: "fr" | "en" = useLocale() === "en" ? "en" : "fr";

  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<PatientRow[] | null>(null);
  const [detail, setDetail] = useState<PatientDetail | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    dateOfBirth: "",
    isActive: true,
  });
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [create, setCreate] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    phone: "",
  });

  const load = useCallback((q: string) => {
    const params = new URLSearchParams({ pageSize: "100" });
    if (q) params.set("q", q);
    return apiFetch<{ items: PatientRow[] }>(`/api/patients?${params}`, {
      headers: authHeaders(),
    }).then((res) => setRows(res.items));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      load(query).catch(() => {
        if (!cancelled) setRows([]);
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, load]);

  async function openDetail(id: string) {
    try {
      const d = await apiFetch<PatientDetail>(`/api/patients/${id}`, {
        headers: authHeaders(),
      });
      setDetail(d);
      setEdit({
        firstName: d.firstName,
        lastName: d.lastName,
        phone: d.phone ?? "",
        dateOfBirth: d.dateOfBirth ? String(d.dateOfBirth).slice(0, 10) : "",
        isActive: d.isActive,
      });
      setEditing(false);
      setDialogOpen(true);
    } catch {
      toast.error(tCommon("error"));
    }
  }

  async function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setBusy(true);
    try {
      await apiFetch(`/api/patients/${detail.id}`, {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: edit.firstName,
          lastName: edit.lastName,
          phone: edit.phone || null,
          dateOfBirth: edit.dateOfBirth || null,
          isActive: edit.isActive,
        }),
      });
      toast.success(tOps("saved"));
      setEditing(false);
      setDialogOpen(false);
      await load(query);
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function createPatient(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/api/patients", {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(create),
      });
      toast.success(tOps("patientCreated"));
      setCreateOpen(false);
      setCreate({ email: "", password: "", firstName: "", lastName: "", phone: "" });
      await load(query);
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-72">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tOps("searchPlaceholder")}
            aria-label={tOps("searchPlaceholder")}
          />
        </div>
        <Button variant="outline" onClick={() => setCreateOpen(true)}>
          {tOps("createPatient")}
        </Button>
      </div>

      <section className="surface-card rounded-3xl p-6">
        {rows === null ? (
          <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)]">{tOps("noPatients")}</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => openDetail(p.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] p-3 text-left text-sm transition-colors hover:border-[var(--primary)]"
                >
                  <span>
                    <span className="font-medium">
                      {p.firstName} {p.lastName}
                    </span>
                    <span className="ml-2 text-[var(--muted-foreground)]">
                      {p.email}
                      {p.phone ? ` · ${p.phone}` : ""}
                    </span>
                  </span>
                  <span className="text-xs text-[var(--muted-foreground)]">
                    {p.isActive ? tOps("active") : tOps("inactive")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ------------------------------------------------- detail dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {detail ? `${detail.firstName} ${detail.lastName}` : ""}
            </DialogTitle>
          </DialogHeader>
          {detail && !editing && (
            <div className="space-y-4 text-sm">
              <dl className="space-y-1.5">
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--muted-foreground)]">{tCommon("email")}</dt>
                  <dd>{detail.email}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--muted-foreground)]">{tCommon("phone")}</dt>
                  <dd>{detail.phone ?? "—"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--muted-foreground)]">
                    {tB("dateOfBirth")}
                  </dt>
                  <dd>{detail.dateOfBirth ? fmtDay(detail.dateOfBirth, locale) : "—"}</dd>
                </div>
              </dl>
              <div>
                <h3 className="mb-2 font-medium">{tOps("recentAppointments")}</h3>
                {detail.appointments.length === 0 ? (
                  <p className="text-[var(--muted-foreground)]">{tApp("noAppointments")}</p>
                ) : (
                  <ul className="space-y-1.5">
                    {detail.appointments.map((a) => (
                      <li
                        key={a.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-2"
                      >
                        <span>
                          {fmtDay(a.startsAt, locale)} ·{" "}
                          {locale === "en" ? a.service.nameEn : a.service.nameFr} · Dr.{" "}
                          {a.doctor.firstName} {a.doctor.lastName}
                        </span>
                        <StatusBadge status={a.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <Button variant="outline" onClick={() => setEditing(true)}>
                {tOps("edit")}
              </Button>
            </div>
          )}
          {detail && editing && (
            <form onSubmit={saveEdit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pe-first">{tCommon("firstName")}</Label>
                  <Input
                    id="pe-first"
                    value={edit.firstName}
                    onChange={(e) => setEdit({ ...edit, firstName: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pe-last">{tCommon("lastName")}</Label>
                  <Input
                    id="pe-last"
                    value={edit.lastName}
                    onChange={(e) => setEdit({ ...edit, lastName: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pe-phone">{tCommon("phone")}</Label>
                  <Input
                    id="pe-phone"
                    value={edit.phone}
                    onChange={(e) => setEdit({ ...edit, phone: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pe-dob">
                    {tB("dateOfBirth")}
                  </Label>
                  <Input
                    id="pe-dob"
                    type="date"
                    value={edit.dateOfBirth}
                    onChange={(e) => setEdit({ ...edit, dateOfBirth: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={busy}>
                  {tCommon("save")}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                  {tCommon("back")}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------------- create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{tOps("createPatient")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={createPatient} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cp-first">{tCommon("firstName")}</Label>
                <Input
                  id="cp-first"
                  value={create.firstName}
                  onChange={(e) => setCreate({ ...create, firstName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-last">{tCommon("lastName")}</Label>
                <Input
                  id="cp-last"
                  value={create.lastName}
                  onChange={(e) => setCreate({ ...create, lastName: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-email">{tCommon("email")}</Label>
              <Input
                id="cp-email"
                type="email"
                value={create.email}
                onChange={(e) => setCreate({ ...create, email: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-phone">{tCommon("phone")}</Label>
              <Input
                id="cp-phone"
                value={create.phone}
                onChange={(e) => setCreate({ ...create, phone: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-pass">{tOps("password")}</Label>
              <Input
                id="cp-pass"
                type="password"
                value={create.password}
                onChange={(e) => setCreate({ ...create, password: e.target.value })}
                required
                minLength={10}
              />
            </div>
            <Button type="submit" disabled={busy}>
              {tOps("createPatient")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
