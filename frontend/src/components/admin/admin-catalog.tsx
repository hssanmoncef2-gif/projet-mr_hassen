"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";
import { pick, type Specialty } from "@/lib/content";

/**
 * Admin → catalog tab (spec §21): specialties + services CRUD.
 * SERVICES_MANAGE guards both.
 */

interface ManageService {
  id: string;
  specialtyId: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  defaultDurationMin: number;
  autoConfirm: boolean;
  imageUrl: string | null;
  isActive: boolean;
  specialty: { id: string; nameFr: string; nameEn: string };
}

interface ManageSpecialty {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  imageUrl: string | null;
  isActive: boolean;
}

const emptyService = {
  specialtyId: "",
  slug: "",
  nameFr: "",
  nameEn: "",
  descriptionFr: "",
  descriptionEn: "",
  defaultDurationMin: 30,
  autoConfirm: true,
  imageUrl: "",
  isActive: true,
};
const emptySpecialty = {
  slug: "",
  nameFr: "",
  nameEn: "",
  descriptionFr: "",
  descriptionEn: "",
  imageUrl: "",
  isActive: true,
};

export function AdminCatalog({ specialties }: { specialties: Specialty[] }) {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const locale: "fr" | "en" = useLocale() === "en" ? "en" : "fr";
  const [services, setServices] = useState<ManageService[] | null>(null);
  const [sForm, setSForm] = useState<typeof emptyService | null>(null);
  const [sEditId, setSEditId] = useState<string | null>(null);
  const [pForm, setPForm] = useState<typeof emptySpecialty | null>(null);
  const [pEditId, setPEditId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [specialtiesLocal, setSpecialtiesLocal] = useState<ManageSpecialty[]>(
    [],
  );

  const reload = useCallback(
    () =>
      Promise.all([
        apiFetch<ManageService[]>("/api/services/manage", {
          headers: authHeaders(),
        }),
        apiFetch<ManageSpecialty[]>("/api/specialties/manage", {
          headers: authHeaders(),
        }),
      ]).then(([sv, sp]) => {
        setServices(sv);
        setSpecialtiesLocal(sp);
      }),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    reload().catch(() => {
      if (!cancelled) setServices([]);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveService(e: FormEvent) {
    e.preventDefault();
    if (!sForm) return;
    setBusy(true);
    try {
      const body = {
        ...sForm,
        descriptionFr: sForm.descriptionFr || undefined,
        descriptionEn: sForm.descriptionEn || undefined,
        imageUrl: sForm.imageUrl || undefined,
      };
      if (sEditId) {
        await apiFetch(`/api/services/${sEditId}`, {
          method: "PATCH",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch("/api/services", {
          method: "POST",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }
      toast.success(t("saved"));
      setSForm(null);
      setSEditId(null);
      await reload();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function saveSpecialty(e: FormEvent) {
    e.preventDefault();
    if (!pForm) return;
    setBusy(true);
    try {
      const body = {
        ...pForm,
        descriptionFr: pForm.descriptionFr || undefined,
        descriptionEn: pForm.descriptionEn || undefined,
        imageUrl: pForm.imageUrl || undefined,
      };
      if (pEditId) {
        await apiFetch(`/api/specialties/${pEditId}`, {
          method: "PATCH",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch("/api/specialties", {
          method: "POST",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }
      toast.success(t("saved"));
      setPForm(null);
      setPEditId(null);
      await reload();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function removeService(id: string) {
    if (!window.confirm(t("confirmDelete"))) return;
    try {
      await apiFetch(`/api/services/${id}`, { method: "DELETE", headers: authHeaders() });
      toast.success(t("deleted"));
      await reload();
    } catch {
      toast.error(tCommon("error"));
    }
  }

  async function removeSpecialty(id: string) {
    if (!window.confirm(t("confirmDelete"))) return;
    try {
      await apiFetch(`/api/specialties/${id}`, { method: "DELETE", headers: authHeaders() });
      toast.success(t("deleted"));
      await reload();
    } catch {
      toast.error(tCommon("error"));
    }
  }

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------- services */}
      <section className="surface-card space-y-3 rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-tight">{tCommon("services")}</h2>
          <Button size="sm" variant="outline" onClick={() => { setSForm({ ...emptyService, specialtyId: specialties[0]?.id ?? "" }); setSEditId(null); }}>
            {t("add")}
          </Button>
        </div>

        {sForm && (
          <form onSubmit={saveService} className="space-y-3 rounded-2xl border border-[var(--border)] p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{tCommon("specialty")}</Label>
                <Select value={sForm.specialtyId || null} onValueChange={(v) => setSForm({ ...sForm, specialtyId: v ? String(v) : "" })}>
                  <SelectTrigger className="w-full"><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    {specialties.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{pick(s, locale, "name")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sv-slug">{t("slug")}</Label>
                <Input id="sv-slug" value={sForm.slug} onChange={(e) => setSForm({ ...sForm, slug: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sv-name-fr">Nom FR</Label>
                <Input id="sv-name-fr" value={sForm.nameFr} onChange={(e) => setSForm({ ...sForm, nameFr: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sv-name-en">Name EN</Label>
                <Input id="sv-name-en" value={sForm.nameEn} onChange={(e) => setSForm({ ...sForm, nameEn: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sv-dur">{t("durationMin")}</Label>
                <Input id="sv-dur" type="number" min={5} max={480} value={sForm.defaultDurationMin} onChange={(e) => setSForm({ ...sForm, defaultDurationMin: Number(e.target.value) })} />
              </div>
              <div className="flex items-center gap-2 pt-6">
                <Checkbox id="sv-auto" checked={sForm.autoConfirm} onCheckedChange={(v) => setSForm({ ...sForm, autoConfirm: v === true })} />
                <Label htmlFor="sv-auto" className="font-normal">{t("autoConfirm")}</Label>
              </div>
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">{t("autoConfirmHint")}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sv-dfr">Description FR</Label>
                <Textarea id="sv-dfr" rows={2} value={sForm.descriptionFr} onChange={(e) => setSForm({ ...sForm, descriptionFr: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sv-den">Description EN</Label>
                <Textarea id="sv-den" rows={2} value={sForm.descriptionEn} onChange={(e) => setSForm({ ...sForm, descriptionEn: e.target.value })} />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Checkbox id="sv-active" checked={sForm.isActive} onCheckedChange={(v) => setSForm({ ...sForm, isActive: v === true })} />
                <Label htmlFor="sv-active" className="font-normal">{t("active")}</Label>
              </div>
              <Button type="submit" size="sm" disabled={busy}>{tCommon("save")}</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setSForm(null)}>{tCommon("cancel")}</Button>
            </div>
          </form>
        )}

        {services === null ? (
          <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
        ) : (
          <ul className="space-y-2">
            {services.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] p-3 text-sm">
                <span>
                  <span className="font-medium">{locale === "en" ? s.nameEn : s.nameFr}</span>
                  <span className="ms-2 text-[var(--muted-foreground)]">
                    {locale === "en" ? s.specialty.nameEn : s.specialty.nameFr} · {s.defaultDurationMin}min ·{" "}
                    {s.autoConfirm ? t("autoConfirm") : "approval"}
                    {!s.isActive && ` · ${t("inactive")}`}
                  </span>
                </span>
                <span className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => { setSForm({ specialtyId: s.specialtyId, slug: s.slug, nameFr: s.nameFr, nameEn: s.nameEn, descriptionFr: s.descriptionFr ?? "", descriptionEn: s.descriptionEn ?? "", defaultDurationMin: s.defaultDurationMin, autoConfirm: s.autoConfirm, imageUrl: s.imageUrl ?? "", isActive: s.isActive }); setSEditId(s.id); }}>
                    {t("edit")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => removeService(s.id)}>{t("delete")}</Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------------------------------------------------- specialties */}
      <section className="surface-card space-y-3 rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-tight">{t("specialties")}</h2>
          <Button size="sm" variant="outline" onClick={() => { setPForm({ ...emptySpecialty }); setPEditId(null); }}>
            {t("add")}
          </Button>
        </div>

        {pForm && (
          <form onSubmit={saveSpecialty} className="space-y-3 rounded-2xl border border-[var(--border)] p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sp-slug">{t("slug")}</Label>
                <Input id="sp-slug" value={pForm.slug} onChange={(e) => setPForm({ ...pForm, slug: e.target.value })} required />
              </div>
              <div className="flex items-center gap-2 pt-6">
                <Checkbox id="sp-active" checked={pForm.isActive} onCheckedChange={(v) => setPForm({ ...pForm, isActive: v === true })} />
                <Label htmlFor="sp-active" className="font-normal">{t("active")}</Label>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sp-name-fr">Nom FR</Label>
                <Input id="sp-name-fr" value={pForm.nameFr} onChange={(e) => setPForm({ ...pForm, nameFr: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sp-name-en">Name EN</Label>
                <Input id="sp-name-en" value={pForm.nameEn} onChange={(e) => setPForm({ ...pForm, nameEn: e.target.value })} required />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={busy}>{tCommon("save")}</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setPForm(null)}>{tCommon("cancel")}</Button>
            </div>
          </form>
        )}

        <ul className="space-y-2">
          {specialtiesLocal.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] p-3 text-sm">
              <span>
                <span className="font-medium">{locale === "en" ? s.nameEn : s.nameFr}</span>
                {!s.isActive && <span className="ms-2 text-[var(--muted-foreground)]">· {t("inactive")}</span>}
              </span>
              <span className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => { setPForm({ slug: s.slug, nameFr: s.nameFr, nameEn: s.nameEn, descriptionFr: s.descriptionFr ?? "", descriptionEn: s.descriptionEn ?? "", imageUrl: s.imageUrl ?? "", isActive: s.isActive }); setPEditId(s.id); }}>
                  {t("edit")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => removeSpecialty(s.id)}>{t("delete")}</Button>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}