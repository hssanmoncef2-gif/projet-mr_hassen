"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";

/**
 * Admin → staff & roles tab (spec §6/§21): staff accounts (admin-created
 * only, no public registration) + custom roles with permission matrix.
 */

const ALL_PERMISSIONS = [
  "APPOINTMENTS_MANAGE",
  "PATIENTS_MANAGE",
  "DOCTORS_MANAGE",
  "SCHEDULES_MANAGE",
  "SERVICES_MANAGE",
  "SETTINGS_MANAGE",
  "STAFF_MANAGE",
  "ROLES_MANAGE",
  "LANDING_MANAGE",
  "ANALYTICS_VIEW",
  "REQUESTS_MANAGE",
  "WAITLIST_MANAGE",
  "AUDIT_VIEW",
] as const;

interface StaffRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  staffProfile: {
    doctorId: string | null;
    role: { id: string; name: string } | null;
  } | null;
}

interface RoleRow {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: Array<{ permission: string }>;
}

interface DoctorOption {
  id: string;
  firstName: string;
  lastName: string;
}

export function AdminStaff({ doctors }: { doctors: DoctorOption[] }) {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const [staff, setStaff] = useState<StaffRow[] | null>(null);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [busy, setBusy] = useState(false);

  // staff form
  const [sForm, setSForm] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    roleId: "",
    doctorId: "",
  });
  const [sEditId, setSEditId] = useState<string | null>(null);
  const [sResetPw, setSResetPw] = useState("");

  // role form
  const [rForm, setRForm] = useState<{ name: string; description: string; permissions: string[] } | null>(null);
  const [rEditId, setREditId] = useState<string | null>(null);

  const reload = useCallback(
    () =>
      Promise.all([
        apiFetch<StaffRow[]>("/api/staff", { headers: authHeaders() }),
        apiFetch<RoleRow[]>("/api/roles", { headers: authHeaders() }),
      ]).then(([st, ro]) => {
        setStaff(st);
        setRoles(ro);
      }),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    reload().catch(() => {
      if (!cancelled) setStaff([]);
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  async function saveStaff(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (sEditId) {
        await apiFetch(`/api/staff/${sEditId}`, {
          method: "PATCH",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: sForm.firstName,
            lastName: sForm.lastName,
            roleId: sForm.roleId || undefined,
            doctorId: sForm.doctorId || null,
            ...(sResetPw ? { resetPassword: sResetPw } : {}),
          }),
        });
      } else {
        await apiFetch("/api/staff", {
          method: "POST",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({
            email: sForm.email,
            password: sForm.password,
            firstName: sForm.firstName,
            lastName: sForm.lastName,
            roleId: sForm.roleId,
            doctorId: sForm.doctorId || undefined,
          }),
        });
      }
      toast.success(t("saved"));
      setSForm({ email: "", password: "", firstName: "", lastName: "", roleId: "", doctorId: "" });
      setSEditId(null);
      setSResetPw("");
      await reload();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function saveRole(e: FormEvent) {
    e.preventDefault();
    if (!rForm) return;
    setBusy(true);
    try {
      if (rEditId) {
        await apiFetch(`/api/roles/${rEditId}`, {
          method: "PATCH",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({
            name: rForm.name,
            description: rForm.description || undefined,
            permissions: rForm.permissions,
          }),
        });
      } else {
        await apiFetch("/api/roles", {
          method: "POST",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({
            name: rForm.name,
            description: rForm.description || undefined,
            permissions: rForm.permissions,
          }),
        });
      }
      toast.success(t("saved"));
      setRForm(null);
      setREditId(null);
      await reload();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function removeRole(id: string) {
    if (!window.confirm(t("confirmDelete"))) return;
    try {
      await apiFetch(`/api/roles/${id}`, { method: "DELETE", headers: authHeaders() });
      toast.success(t("deleted"));
      await reload();
    } catch {
      toast.error(tCommon("error"));
    }
  }

  return (
    <div className="space-y-6">
      {/* ---------------------------------------------------------- staff */}
      <section className="surface-card space-y-3 rounded-3xl p-6">
        <h2 className="font-display text-xl font-bold tracking-tight">{t("staffTab")}</h2>

        <form onSubmit={saveStaff} className="space-y-3 rounded-2xl border border-[var(--border)] p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="st-first">{tCommon("firstName")}</Label>
              <Input id="st-first" value={sForm.firstName} onChange={(e) => setSForm({ ...sForm, firstName: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-last">{tCommon("lastName")}</Label>
              <Input id="st-last" value={sForm.lastName} onChange={(e) => setSForm({ ...sForm, lastName: e.target.value })} required />
            </div>
            {!sEditId && (
              <div className="space-y-1.5">
                <Label htmlFor="st-email">{tCommon("email")}</Label>
                <Input id="st-email" type="email" value={sForm.email} onChange={(e) => setSForm({ ...sForm, email: e.target.value })} required />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="st-pass">{sEditId ? t("resetPassword") : tCommon("password")}</Label>
              <Input
                id="st-pass"
                type="password"
                value={sEditId ? sResetPw : sForm.password}
                onChange={(e) =>
                  sEditId ? setSResetPw(e.target.value) : setSForm({ ...sForm, password: e.target.value })
                }
                required={!sEditId}
                minLength={sEditId && sResetPw ? 10 : undefined}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("role")}</Label>
              <Select value={sForm.roleId || null} onValueChange={(v) => setSForm({ ...sForm, roleId: v ? String(v) : "" })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("doctorLink")}</Label>
              <Select value={sForm.doctorId || "none"} onValueChange={(v) => setSForm({ ...sForm, doctorId: v === "none" ? "" : String(v ?? "") })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("noDoctorLink")}</SelectItem>
                  {doctors.map((d) => (
                    <SelectItem key={d.id} value={d.id}>Dr. {d.firstName} {d.lastName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy || (!sEditId && !sForm.roleId)}>
              {sEditId ? tCommon("save") : t("addStaff")}
            </Button>
            {sEditId && (
              <Button type="button" size="sm" variant="ghost" onClick={() => { setSEditId(null); setSResetPw(""); setSForm({ email: "", password: "", firstName: "", lastName: "", roleId: "", doctorId: "" }); }}>
                {tCommon("cancel")}
              </Button>
            )}
          </div>
        </form>

        {staff === null ? (
          <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
        ) : (
          <ul className="space-y-2">
            {staff.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] p-3 text-sm">
                <span>
                  <span className="font-medium">{s.firstName} {s.lastName}</span>
                  <span className="ms-2 text-[var(--muted-foreground)]">
                    {s.email} · {s.staffProfile?.role?.name ?? "—"}
                    {!s.isActive && ` · ${t("inactive")}`}
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSEditId(s.id);
                    setSForm({
                      email: s.email,
                      password: "",
                      firstName: s.firstName,
                      lastName: s.lastName,
                      roleId: s.staffProfile?.role?.id ?? "",
                      doctorId: s.staffProfile?.doctorId ?? "",
                    });
                  }}
                >
                  {t("edit")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------------------------------------------------------- roles */}
      <section className="surface-card space-y-3 rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-tight">{t("createRole")}</h2>
          <Button size="sm" variant="outline" onClick={() => { setRForm({ name: "", description: "", permissions: [] }); setREditId(null); }}>
            {t("add")}
          </Button>
        </div>

        {rForm && (
          <form onSubmit={saveRole} className="space-y-3 rounded-2xl border border-[var(--border)] p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ro-name">Nom / Name</Label>
                <Input id="ro-name" value={rForm.name} onChange={(e) => setRForm({ ...rForm, name: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ro-desc">Description</Label>
                <Input id="ro-desc" value={rForm.description} onChange={(e) => setRForm({ ...rForm, description: e.target.value })} />
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">{t("permissions")}</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ALL_PERMISSIONS.map((p) => (
                  <div key={p} className="flex items-center gap-2">
                    <Checkbox
                      id={`ro-${p}`}
                      checked={rForm.permissions.includes(p)}
                      onCheckedChange={(v) =>
                        setRForm({
                          ...rForm,
                          permissions:
                            v === true
                              ? [...rForm.permissions, p]
                              : rForm.permissions.filter((x) => x !== p),
                        })
                      }
                    />
                    <Label htmlFor={`ro-${p}`} className="font-mono text-xs font-normal">
                      {p}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={busy}>{tCommon("save")}</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setRForm(null)}>{tCommon("cancel")}</Button>
            </div>
          </form>
        )}

        <ul className="space-y-2">
          {roles.map((r) => (
            <li key={r.id} className="rounded-2xl border border-[var(--border)] p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <span className="font-medium">{r.name}</span>
                  {r.isSystem && (
                    <span className="ms-2 rounded-xl bg-[var(--muted)] px-2 py-0.5 text-[10px] uppercase tracking-wide text-[var(--muted-foreground)]">
                      {t("systemRole")}
                    </span>
                  )}
                  <span className="ms-2 text-[var(--muted-foreground)]">
                    {r.permissions.length} perms
                  </span>
                </span>
                {!r.isSystem && (
                  <span className="flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setRForm({
                          name: r.name,
                          description: r.description ?? "",
                          permissions: r.permissions.map((p) => p.permission),
                        });
                        setREditId(r.id);
                      }}
                    >
                      {t("edit")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => removeRole(r.id)}>{t("delete")}</Button>
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}