/**
 * Ambient aurora background (design system v2): slow-drifting pastel
 * gradient orbs behind all pages. Pure CSS — no JS, no heavy dependencies.
 * Disabled under prefers-reduced-motion via globals.css.
 */
export function AuroraBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* violet crown */}
      <div
        className="aurora-orb-a absolute -top-40 left-1/2 h-[34rem] w-[54rem] -translate-x-1/2 rounded-full opacity-60 blur-3xl dark:opacity-40"
        style={{
          background:
            "radial-gradient(closest-side, rgba(196,181,253,0.75), rgba(196,181,253,0))",
        }}
      />
      {/* cyan west */}
      <div
        className="aurora-orb-b absolute -left-52 top-1/3 h-[30rem] w-[30rem] rounded-full opacity-50 blur-3xl dark:opacity-30"
        style={{
          background:
            "radial-gradient(closest-side, rgba(165,243,252,0.8), rgba(165,243,252,0))",
        }}
      />
      {/* blue east */}
      <div
        className="aurora-orb-a absolute -right-52 top-1/4 h-[32rem] w-[32rem] rounded-full opacity-50 blur-3xl dark:opacity-30"
        style={{
          animationDelay: "-18s",
          background:
            "radial-gradient(closest-side, rgba(191,219,254,0.85), rgba(191,219,254,0))",
        }}
      />
      {/* pink floor glow */}
      <div
        className="aurora-orb-b absolute -bottom-64 left-1/4 h-[36rem] w-[46rem] rounded-full opacity-40 blur-3xl dark:opacity-25"
        style={{
          animationDelay: "-30s",
          background:
            "radial-gradient(closest-side, rgba(251,207,232,0.7), rgba(251,207,232,0))",
        }}
      />
    </div>
  );
}