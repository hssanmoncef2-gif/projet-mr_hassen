"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";

/**
 * Admin → landing tab (spec §7/§21): intro/taglines + testimonials and FAQ
 * CRUD. Content is admin-managed without source edits.
 */

interface Testimonial {
  id: string;
  authorName: string;
  authorLocation: string | null;
  quoteFr: string;
  quoteEn: string;
  rating: number | null;
  isActive: boolean;
  sortOrder: number;
}

interface Faq {
  id: string;
  questionFr: string;
  questionEn: string;
  answerFr: string;
  answerEn: string;
  isActive: boolean;
  sortOrder: number;
}

interface LandingData {
  settings: {
    taglineFr: string | null;
    taglineEn: string | null;
    introFr: string | null;
    introEn: string | null;
  };
  testimonials: Testimonial[];
  faqs: Faq[];
}

const emptyTestimonial = {
  authorName: "",
  authorLocation: "",
  quoteFr: "",
  quoteEn: "",
  rating: 5,
  sortOrder: 0,
};
const emptyFaq = {
  questionFr: "",
  questionEn: "",
  answerFr: "",
  answerEn: "",
  sortOrder: 0,
};

export function AdminLanding() {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const [data, setData] = useState<LandingData | null>(null);
  const [content, setContent] = useState({
    taglineFr: "",
    taglineEn: "",
    introFr: "",
    introEn: "",
  });
  const [busy, setBusy] = useState(false);
  const [tForm, setTForm] = useState<typeof emptyTestimonial | null>(null);
  const [tEditId, setTEditId] = useState<string | null>(null);
  const [fForm, setFForm] = useState<typeof emptyFaq | null>(null);
  const [fEditId, setFEditId] = useState<string | null>(null);

  const reload = () =>
    apiFetch<LandingData>("/api/landing", { headers: authHeaders() }).then((d) => {
      setData(d);
      setContent({
        taglineFr: d.settings.taglineFr ?? "",
        taglineEn: d.settings.taglineEn ?? "",
        introFr: d.settings.introFr ?? "",
        introEn: d.settings.introEn ?? "",
      });
    });

  useEffect(() => {
    let cancelled = false;
    reload().catch(() => {
      if (!cancelled) setData({ settings: { taglineFr: null, taglineEn: null, introFr: null, introEn: null }, testimonials: [], faqs: [] });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!data) {
    return (
      <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
    );
  }

  async function saveContent(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/api/landing/content", {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(content),
      });
      toast.success(t("saved"));
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function saveTestimonial(e: FormEvent) {
    e.preventDefault();
    if (!tForm) return;
    setBusy(true);
    try {
      if (tEditId) {
        await apiFetch(`/api/landing/testimonials/${tEditId}`, {
          method: "PATCH",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(tForm),
        });
      } else {
        await apiFetch("/api/landing/testimonials", {
          method: "POST",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(tForm),
        });
      }
      toast.success(t("saved"));
      setTForm(null);
      setTEditId(null);
      await reload();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function saveFaq(e: FormEvent) {
    e.preventDefault();
    if (!fForm) return;
    setBusy(true);
    try {
      if (fEditId) {
        await apiFetch(`/api/landing/faq/${fEditId}`, {
          method: "PATCH",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(fForm),
        });
      } else {
        await apiFetch("/api/landing/faq", {
          method: "POST",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(fForm),
        });
      }
      toast.success(t("saved"));
      setFForm(null);
      setFEditId(null);
      await reload();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function removeTestimonial(id: string) {
    if (!window.confirm(t("confirmDelete"))) return;
    try {
      await apiFetch(`/api/landing/testimonials/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      toast.success(t("deleted"));
      await reload();
    } catch {
      toast.error(tCommon("error"));
    }
  }

  async function removeFaq(id: string) {
    if (!window.confirm(t("confirmDelete"))) return;
    try {
      await apiFetch(`/api/landing/faq/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      toast.success(t("deleted"));
      await reload();
    } catch {
      toast.error(tCommon("error"));
    }
  }

  async function toggleTestimonialActive(w: Testimonial) {
    try {
      await apiFetch(`/api/landing/testimonials/${w.id}`, {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !w.isActive }),
      });
      await reload();
    } catch {
      toast.error(tCommon("error"));
    }
  }

  async function toggleFaqActive(w: Faq) {
    try {
      await apiFetch(`/api/landing/faq/${w.id}`, {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !w.isActive }),
      });
      await reload();
    } catch {
      toast.error(tCommon("error"));
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={saveContent} className="surface-card space-y-4 rounded-3xl p-6">
        <h2 className="font-display text-xl font-bold tracking-tight">{t("content")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ld-tag-fr">Tagline FR</Label>
            <Input id="ld-tag-fr" value={content.taglineFr} onChange={(e) => setContent({ ...content, taglineFr: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ld-tag-en">Tagline EN</Label>
            <Input id="ld-tag-en" value={content.taglineEn} onChange={(e) => setContent({ ...content, taglineEn: e.target.value })} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ld-intro-fr">Intro FR</Label>
            <Textarea id="ld-intro-fr" rows={3} value={content.introFr} onChange={(e) => setContent({ ...content, introFr: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ld-intro-en">Intro EN</Label>
            <Textarea id="ld-intro-en" rows={3} value={content.introEn} onChange={(e) => setContent({ ...content, introEn: e.target.value })} />
          </div>
        </div>
        <Button type="submit" disabled={busy}>{tCommon("save")}</Button>
      </form>

      {/* --------------------------------------------------- testimonials */}
      <section className="surface-card space-y-3 rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-tight">{t("testimonials")}</h2>
          <Button size="sm" variant="outline" onClick={() => { setTForm({ ...emptyTestimonial }); setTEditId(null); }}>
            {t("add")}
          </Button>
        </div>
        {tForm && (
          <form onSubmit={saveTestimonial} className="space-y-3 rounded-2xl border border-[var(--border)] p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="tm-name">{t("authorName")}</Label>
                <Input id="tm-name" value={tForm.authorName} onChange={(e) => setTForm({ ...tForm, authorName: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tm-loc">{t("authorLocation")}</Label>
                <Input id="tm-loc" value={tForm.authorLocation ?? ""} onChange={(e) => setTForm({ ...tForm, authorLocation: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tm-rating">{t("rating")}</Label>
                <Input id="tm-rating" type="number" min={1} max={5} value={tForm.rating ?? 5} onChange={(e) => setTForm({ ...tForm, rating: Number(e.target.value) })} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tm-qfr">{t("quoteFr")}</Label>
                <Textarea id="tm-qfr" rows={2} value={tForm.quoteFr} onChange={(e) => setTForm({ ...tForm, quoteFr: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tm-qen">{t("quoteEn")}</Label>
                <Textarea id="tm-qen" rows={2} value={tForm.quoteEn} onChange={(e) => setTForm({ ...tForm, quoteEn: e.target.value })} required />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={busy}>{tCommon("save")}</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setTForm(null)}>{tCommon("cancel")}</Button>
            </div>
          </form>
        )}
        <ul className="space-y-2">
          {data.testimonials.map((w) => (
            <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] p-3 text-sm">
              <span>
                <span className="font-medium">{w.authorName}</span>
                {w.authorLocation ? ` · ${w.authorLocation}` : ""} · {w.rating ?? 5}★
                <span className="block text-xs text-[var(--muted-foreground)]">{w.quoteFr}</span>
              </span>
              <span className="flex items-center gap-2">
                <button
                  type="button"
                  className={`rounded-xl px-2 py-0.5 text-xs ${w.isActive ? "bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed)]" : "bg-[var(--muted)] text-[var(--muted-foreground)]"}`}
                  onClick={() => toggleTestimonialActive(w)}
                >
                  {w.isActive ? t("active") : t("inactive")}
                </button>
                <Button size="sm" variant="ghost" onClick={() => { setTForm({ authorName: w.authorName, authorLocation: w.authorLocation ?? "", quoteFr: w.quoteFr, quoteEn: w.quoteEn, rating: w.rating ?? 5, sortOrder: w.sortOrder }); setTEditId(w.id); }}>
                  {t("edit")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => removeTestimonial(w.id)}>{t("delete")}</Button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* ------------------------------------------------------------- FAQ */}
      <section className="surface-card space-y-3 rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-tight">{t("faqs")}</h2>
          <Button size="sm" variant="outline" onClick={() => { setFForm({ ...emptyFaq }); setFEditId(null); }}>
            {t("add")}
          </Button>
        </div>
        {fForm && (
          <form onSubmit={saveFaq} className="space-y-3 rounded-2xl border border-[var(--border)] p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fq-qfr">{t("questionFr")}</Label>
                <Input id="fq-qfr" value={fForm.questionFr} onChange={(e) => setFForm({ ...fForm, questionFr: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fq-qen">{t("questionEn")}</Label>
                <Input id="fq-qen" value={fForm.questionEn} onChange={(e) => setFForm({ ...fForm, questionEn: e.target.value })} required />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fq-afr">{t("answerFr")}</Label>
                <Textarea id="fq-afr" rows={2} value={fForm.answerFr} onChange={(e) => setFForm({ ...fForm, answerFr: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fq-aen">{t("answerEn")}</Label>
                <Textarea id="fq-aen" rows={2} value={fForm.answerEn} onChange={(e) => setFForm({ ...fForm, answerEn: e.target.value })} required />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={busy}>{tCommon("save")}</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setFForm(null)}>{tCommon("cancel")}</Button>
            </div>
          </form>
        )}
        <ul className="space-y-2">
          {data.faqs.map((w) => (
            <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] p-3 text-sm">
              <span>
                <span className="font-medium">{w.questionFr}</span>
                <span className="block text-xs text-[var(--muted-foreground)]">{w.answerFr.slice(0, 80)}…</span>
              </span>
              <span className="flex items-center gap-2">
                <button
                  type="button"
                  className={`rounded-xl px-2 py-0.5 text-xs ${w.isActive ? "bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed)]" : "bg-[var(--muted)] text-[var(--muted-foreground)]"}`}
                  onClick={() => toggleFaqActive(w)}
                >
                  {w.isActive ? t("active") : t("inactive")}
                </button>
                <Button size="sm" variant="ghost" onClick={() => { setFForm({ questionFr: w.questionFr, questionEn: w.questionEn, answerFr: w.answerFr, answerEn: w.answerEn, sortOrder: w.sortOrder }); setFEditId(w.id); }}>
                  {t("edit")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => removeFaq(w.id)}>{t("delete")}</Button>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}