import { Suspense } from "react";
import Image from "next/image";
import { getApiHealth } from "@/lib/api";

async function ApiStatusChip() {
  let label = "unreachable";
  let ok = false;
  try {
    const health = await getApiHealth();
    ok = health.status === "ok";
    const db = health.info?.database?.status ?? "?";
    label = ok ? `API connected · DB ${db}` : "API degraded";
  } catch {
    /* backend not running yet — chip stays red */
  }
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium ${
        ok
          ? "bg-emerald-100/80 text-emerald-800"
          : "bg-rose-100/80 text-rose-800"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${ok ? "bg-emerald-500" : "bg-rose-500"}`}
      />
      {label}
    </span>
  );
}

export default async function HomePage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div
        className="w-full max-w-xl rounded-3xl border p-10 text-center shadow-xl shadow-cyan-900/5 backdrop-blur-xl"
        style={{
          background: "var(--glass)",
          borderColor: "var(--glass-border)",
        }}
      >
        <Image
          src="/logos/logo.svg"
          alt="Carevia"
          width={72}
          height={72}
          className="mx-auto mb-6"
          priority
        />
        <h1 className="text-4xl font-semibold tracking-tight">Carevia</h1>
        <p className="mt-3 text-lg text-[var(--muted)]">
          Des soins, en toute simplicité. · Care made simple.
        </p>
        <div className="mt-8">
          <Suspense
            fallback={
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-100/80 px-4 py-1.5 text-sm font-medium text-slate-600">
                <span className="h-2 w-2 animate-pulse rounded-full bg-slate-400" />
                checking API…
              </span>
            }
          >
            <ApiStatusChip />
          </Suspense>
        </div>
        <p className="mt-8 text-xs text-[var(--muted)]">
          Foundation scaffold (Phase 1) — landing page, booking and dashboards
          come in later phases.
        </p>
      </div>
    </main>
  );
}