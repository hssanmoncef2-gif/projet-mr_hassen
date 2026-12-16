"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";

/**
 * Admin → clinic tab (spec §21): clinic identity, booking rules,
 * notification settings, opening hours. All via SETTINGS_MANAGE endpoints.
 */

interface OpeningHour {
  dayOfWeek: number;
  isOpen: boolean;
  openMinute: number | null;
  closeMinute: number | null;
}

interface ClinicSettings {
  clinicName: string;
  taglineFr: string | null;
  taglineEn: string | null;
  introFr: string | null;
  introEn: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  logoUrl: string | null;
  cooldownMinutes: number;
  cancellationDeadlineHours: number;
  rescheduleDeadlineHours: number;
  waitlistClaimExpiryMinutes: number;
  allowGuestBooking: boolean;
  maxAdvanceBookingDays: number;
  notifyOnConfirm: boolean;
  notifyOnChange: boolean;
  notifyOnCancel: boolean;
  notifyReminders: boolean;
  reminderLeadHours: number;
  openingHours: OpeningHour[];
}

function minuteToTime(m: number | null): string {
  if (m == null) return "";
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

function timeToMinute(v: string): number | null {
  if (!v) return null;
  const [h, m] = v.split(":").map(Number);
  return h * 60 + m;
}

export function AdminClinic() {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const [settings, setSettings] = useState<ClinicSettings | null>(null);
  const [hours, setHours] = useState<OpeningHour[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiFetch<ClinicSettings>("/api/settings", { headers: authHeaders() })
      .then((s) => {
        if (cancelled) return;
        setSettings(s);
        setHours(
          [...(s.openingHours ?? [])].sort((a, b) => a.dayOfWeek - b.dayOfWeek),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!settings) {
    return (
      <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
    );
  }

  const set = (patch: Partial<ClinicSettings>) =>
    setSettings({ ...settings, ...patch });

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setBusy(true);
    try {
      await apiFetch("/api/settings", {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          clinicName: settings.clinicName,
          taglineFr: settings.taglineFr,
          taglineEn: settings.taglineEn,
          introFr: settings.introFr,
          introEn: settings.introEn,
          address: settings.address,
          city: settings.city,
          phone: settings.phone,
          email: settings.email,
          website: settings.website,
          cooldownMinutes: settings.cooldownMinutes,
          cancellationDeadlineHours: settings.cancellationDeadlineHours,
          rescheduleDeadlineHours: settings.rescheduleDeadlineHours,
          waitlistClaimExpiryMinutes: settings.waitlistClaimExpiryMinutes,
          allowGuestBooking: settings.allowGuestBooking,
          maxAdvanceBookingDays: settings.maxAdvanceBookingDays,
          notifyOnConfirm: settings.notifyOnConfirm,
          notifyOnChange: settings.notifyOnChange,
          notifyOnCancel: settings.notifyOnCancel,
          notifyReminders: settings.notifyReminders,
          reminderLeadHours: settings.reminderLeadHours,
        }),
      });
      toast.success(t("saved"));
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function saveHours() {
    setBusy(true);
    try {
      await apiFetch("/api/settings/opening-hours", {
        method: "PUT",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ hours }),
      });
      toast.success(t("saved"));
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  const dayNames = tCommon.raw("dayNames") as string[];

  return (
    <div className="space-y-6">
      <form onSubmit={saveSettings} className="surface-card space-y-5 rounded-3xl p-6">
        <h2 className="font-display text-xl font-bold tracking-tight">{t("settings")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="cl-name">{tCommon("appName")}</Label>
            <Input id="cl-name" value={settings.clinicName} onChange={(e) => set({ clinicName: e.target.value })} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-phone">{tCommon("phone")}</Label>
            <Input id="cl-phone" value={settings.phone ?? ""} onChange={(e) => set({ phone: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-email">{tCommon("email")}</Label>
            <Input id="cl-email" type="email" value={settings.email ?? ""} onChange={(e) => set({ email: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-website">Website</Label>
            <Input id="cl-website" value={settings.website ?? ""} onChange={(e) => set({ website: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-address">{tCommon("address")}</Label>
            <Input id="cl-address" value={settings.address ?? ""} onChange={(e) => set({ address: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-city">Ville / City</Label>
            <Input id="cl-city" value={settings.city ?? ""} onChange={(e) => set({ city: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-tag-fr">Tagline FR</Label>
            <Input id="cl-tag-fr" value={settings.taglineFr ?? ""} onChange={(e) => set({ taglineFr: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-tag-en">Tagline EN</Label>
            <Input id="cl-tag-en" value={settings.taglineEn ?? ""} onChange={(e) => set({ taglineEn: e.target.value })} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="cl-intro-fr">Intro FR</Label>
            <Textarea id="cl-intro-fr" rows={3} value={settings.introFr ?? ""} onChange={(e) => set({ introFr: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-intro-en">Intro EN</Label>
            <Textarea id="cl-intro-en" rows={3} value={settings.introEn ?? ""} onChange={(e) => set({ introEn: e.target.value })} />
          </div>
        </div>

        <h3 className="pt-2 text-sm font-semibold">{t("bookingRules")}</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="cl-cool">{t("cooldownMinutes")}</Label>
            <Input id="cl-cool" type="number" min={0} max={120} value={settings.cooldownMinutes} onChange={(e) => set({ cooldownMinutes: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-cancel">{t("cancellationDeadlineHours")}</Label>
            <Input id="cl-cancel" type="number" min={0} max={336} value={settings.cancellationDeadlineHours} onChange={(e) => set({ cancellationDeadlineHours: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-resch">{t("rescheduleDeadlineHours")}</Label>
            <Input id="cl-resch" type="number" min={0} max={336} value={settings.rescheduleDeadlineHours} onChange={(e) => set({ rescheduleDeadlineHours: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-wl">{t("waitlistClaimExpiryMinutes")}</Label>
            <Input id="cl-wl" type="number" min={5} max={1440} value={settings.waitlistClaimExpiryMinutes} onChange={(e) => set({ waitlistClaimExpiryMinutes: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cl-adv">{t("maxAdvanceBookingDays")}</Label>
            <Input id="cl-adv" type="number" min={1} max={365} value={settings.maxAdvanceBookingDays} onChange={(e) => set({ maxAdvanceBookingDays: Number(e.target.value) })} />
          </div>
          <div className="flex items-center gap-2 pt-6">
            <Checkbox id="cl-guest" checked={settings.allowGuestBooking} onCheckedChange={(v) => set({ allowGuestBooking: v === true })} />
            <Label htmlFor="cl-guest" className="font-normal">{t("allowGuestBooking")}</Label>
          </div>
        </div>

        <h3 className="pt-2 text-sm font-semibold">{t("notificationSettings")}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["notifyOnConfirm", t("notifyOnConfirm")],
              ["notifyOnChange", t("notifyOnChange")],
              ["notifyOnCancel", t("notifyOnCancel")],
              ["notifyReminders", t("notifyReminders")],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex items-center gap-2">
              <Checkbox
                id={`cl-${key}`}
                checked={settings[key]}
                onCheckedChange={(v) => set({ [key]: v === true } as Partial<ClinicSettings>)}
              />
              <Label htmlFor={`cl-${key}`} className="font-normal">{label}</Label>
            </div>
          ))}
          <div className="space-y-1.5">
            <Label htmlFor="cl-remind">{t("reminderLeadHours")}</Label>
            <Input id="cl-remind" type="number" min={1} max={168} value={settings.reminderLeadHours} onChange={(e) => set({ reminderLeadHours: Number(e.target.value) })} />
          </div>
        </div>

        <Button type="submit" disabled={busy}>{tCommon("save")}</Button>
      </form>

      <section className="surface-card space-y-3 rounded-3xl p-6">
        <h2 className="font-display text-xl font-bold tracking-tight">{t("openingHours")}</h2>
        <ul className="space-y-2">
          {hours.map((h, i) => (
            <li key={h.dayOfWeek} className="flex flex-wrap items-center gap-3 text-sm">
              <span className="w-24 font-medium">{dayNames[h.dayOfWeek]}</span>
              <div className="flex items-center gap-2">
                <Checkbox
                  id={`oh-${h.dayOfWeek}`}
                  checked={h.isOpen}
                  onCheckedChange={(v) => {
                    const next = [...hours];
                    next[i] = { ...h, isOpen: v === true };
                    setHours(next);
                  }}
                />
                <Label htmlFor={`oh-${h.dayOfWeek}`} className="font-normal">
                  {h.isOpen ? t("open") : t("closed")}
                </Label>
              </div>
              {h.isOpen && (
                <>
                  <Input
                    type="time"
                    className="w-32"
                    value={minuteToTime(h.openMinute)}
                    onChange={(e) => {
                      const next = [...hours];
                      next[i] = { ...h, openMinute: timeToMinute(e.target.value) };
                      setHours(next);
                    }}
                  />
                  <span className="text-[var(--muted-foreground)]">→</span>
                  <Input
                    type="time"
                    className="w-32"
                    value={minuteToTime(h.closeMinute)}
                    onChange={(e) => {
                      const next = [...hours];
                      next[i] = { ...h, closeMinute: timeToMinute(e.target.value) };
                      setHours(next);
                    }}
                  />
                </>
              )}
            </li>
          ))}
        </ul>
        <Button disabled={busy} onClick={saveHours}>{tCommon("save")}</Button>
      </section>
    </div>
  );
}