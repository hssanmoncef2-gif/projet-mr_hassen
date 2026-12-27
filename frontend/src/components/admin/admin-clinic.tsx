"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
  Building2,
  Bell,
  Clock3,
  SlidersHorizontal,
  Check,
  MapPin,
  Phone,
} from "lucide-react";
import { Preference, RuleField } from "./clinic-fields";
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
  const [section, setSection] = useState("settings");
  const [error, setError] = useState(false);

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
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!settings) {
    return (
      <p className="text-sm text-[var(--muted-foreground)]">
        {error ? tCommon("error") : tCommon("loading")}
      </p>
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
  const sections = [
    ["settings", Building2],
    ["bookingRules", SlidersHorizontal],
    ["notificationSettings", Bell],
    ["openingHours", Clock3],
  ] as const;

  return (
    <div className="clinic-editor">
      <section className="workspace-banner clinic-banner">
        <h2>{settings.clinicName}</h2>
        <div className="clinic-meta">
          {settings.city && (
            <span>
              <MapPin size={16} />
              {settings.city}
            </span>
          )}
          {settings.phone && (
            <span>
              <Phone size={16} />
              {settings.phone}
            </span>
          )}
        </div>
      </section>
      <div className="clinic-body">
        <nav aria-label={t("clinic")}>
          {sections.map(([key, Icon]) => (
            <button
              key={key}
              aria-pressed={section === key}
              onClick={() => setSection(key)}
            >
              <Icon size={19} />
              {t(key)}
            </button>
          ))}
        </nav>
        <div className="clinic-panel">
          <h2 key={section}>{t(section)}</h2>
          <form onSubmit={saveSettings} hidden={section === "openingHours"}>
            <div hidden={section !== "settings"} className="clinic-fields">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="cl-name">{tCommon("appName")}</Label>
                  <Input
                    id="cl-name"
                    value={settings.clinicName}
                    onChange={(e) => set({ clinicName: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cl-phone">{tCommon("phone")}</Label>
                  <Input
                    id="cl-phone"
                    value={settings.phone ?? ""}
                    onChange={(e) => set({ phone: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cl-email">{tCommon("email")}</Label>
                  <Input
                    id="cl-email"
                    type="email"
                    value={settings.email ?? ""}
                    onChange={(e) => set({ email: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cl-website">{t("website")}</Label>
                  <Input
                    id="cl-website"
                    value={settings.website ?? ""}
                    onChange={(e) => set({ website: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cl-address">{tCommon("address")}</Label>
                  <Input
                    id="cl-address"
                    value={settings.address ?? ""}
                    onChange={(e) => set({ address: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cl-city">{t("city")}</Label>
                  <Input
                    id="cl-city"
                    value={settings.city ?? ""}
                    onChange={(e) => set({ city: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cl-tag-fr">{t("tagline")} · FR</Label>
                  <Input
                    id="cl-tag-fr"
                    value={settings.taglineFr ?? ""}
                    onChange={(e) => set({ taglineFr: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cl-tag-en">{t("tagline")} · EN</Label>
                  <Input
                    id="cl-tag-en"
                    value={settings.taglineEn ?? ""}
                    onChange={(e) => set({ taglineEn: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="cl-intro-fr">{t("intro")} · FR</Label>
                  <Textarea
                    id="cl-intro-fr"
                    rows={3}
                    value={settings.introFr ?? ""}
                    onChange={(e) => set({ introFr: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cl-intro-en">{t("intro")} · EN</Label>
                  <Textarea
                    id="cl-intro-en"
                    rows={3}
                    value={settings.introEn ?? ""}
                    onChange={(e) => set({ introEn: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div hidden={section !== "bookingRules"} className="clinic-fields">
              <RuleField
                id="cl-cool"
                label={t("cooldownMinutes")}
                min={0}
                max={120}
                value={settings.cooldownMinutes}
                onChange={(value) => set({ cooldownMinutes: value })}
              />
              <RuleField
                id="cl-cancel"
                label={t("cancellationDeadlineHours")}
                min={0}
                max={336}
                value={settings.cancellationDeadlineHours}
                onChange={(value) => set({ cancellationDeadlineHours: value })}
              />
              <RuleField
                id="cl-resch"
                label={t("rescheduleDeadlineHours")}
                min={0}
                max={336}
                value={settings.rescheduleDeadlineHours}
                onChange={(value) => set({ rescheduleDeadlineHours: value })}
              />
              <RuleField
                id="cl-wl"
                label={t("waitlistClaimExpiryMinutes")}
                min={5}
                max={1440}
                value={settings.waitlistClaimExpiryMinutes}
                onChange={(value) => set({ waitlistClaimExpiryMinutes: value })}
              />
              <RuleField
                id="cl-adv"
                label={t("maxAdvanceBookingDays")}
                min={1}
                max={365}
                value={settings.maxAdvanceBookingDays}
                onChange={(value) => set({ maxAdvanceBookingDays: value })}
              />
              <Preference
                id="cl-guest"
                label={t("allowGuestBooking")}
                checked={settings.allowGuestBooking}
                onChange={(allowGuestBooking) => set({ allowGuestBooking })}
              />
            </div>

            <div
              hidden={section !== "notificationSettings"}
              className="clinic-fields"
            >
              {(
                [
                  ["notifyOnConfirm", t("notifyOnConfirm")],
                  ["notifyOnChange", t("notifyOnChange")],
                  ["notifyOnCancel", t("notifyOnCancel")],
                  ["notifyReminders", t("notifyReminders")],
                ] as const
              ).map(([key, label]) => (
                <Preference
                  key={key}
                  id={`cl-${key}`}
                  label={label}
                  checked={settings[key]}
                  onChange={(value) => set({ [key]: value })}
                />
              ))}
              <RuleField
                id="cl-remind"
                label={t("reminderLeadHours")}
                min={1}
                max={168}
                value={settings.reminderLeadHours}
                onChange={(value) => set({ reminderLeadHours: value })}
              />
            </div>

            <Button type="submit" disabled={busy}>
              <Check />
              {tCommon("save")}
            </Button>
          </form>

          <section hidden={section !== "openingHours"} className="clinic-hours">
            <ul className="space-y-2">
              {hours.map((h, i) => (
                <li
                  key={h.dayOfWeek}
                  className="flex flex-wrap items-center gap-3 text-sm"
                >
                  <span className="w-24 font-medium">
                    {dayNames[h.dayOfWeek]}
                  </span>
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
                    <Label
                      htmlFor={`oh-${h.dayOfWeek}`}
                      className="font-normal"
                    >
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
                          next[i] = {
                            ...h,
                            openMinute: timeToMinute(e.target.value),
                          };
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
                          next[i] = {
                            ...h,
                            closeMinute: timeToMinute(e.target.value),
                          };
                          setHours(next);
                        }}
                      />
                    </>
                  )}
                </li>
              ))}
            </ul>
            <Button disabled={busy} onClick={saveHours}>
              {tCommon("save")}
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}
