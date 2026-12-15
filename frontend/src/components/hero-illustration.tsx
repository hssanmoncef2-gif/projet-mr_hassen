/**
 * Warm editorial hero illustration: calm layered hills, sun and a care
 * cross motif in the brand palette. Pure inline SVG — no photo, no
 * gradient washes. Decorative.
 */
export function HeroIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 420"
      role="img"
      aria-hidden
      className={className}
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="640" height="420" fill="var(--surface-2)" />
      <circle cx="500" cy="96" r="52" fill="var(--terracotta)" opacity="0.55" />
      <path
        d="M0 300 Q 160 210 320 268 T 640 240 V 420 H 0 Z"
        fill="var(--sage)"
        opacity="0.5"
      />
      <path
        d="M0 340 Q 200 268 400 316 T 640 300 V 420 H 0 Z"
        fill="var(--primary)"
        opacity="0.85"
      />
      <g stroke="var(--primary)" strokeWidth="10" strokeLinecap="round">
        <path d="M320 128 v 72 M284 164 h 72" />
      </g>
      <circle cx="320" cy="164" r="64" fill="none" stroke="var(--primary)" strokeWidth="3" opacity="0.5" />
      <g fill="var(--primary-foreground)" opacity="0.9">
        <circle cx="120" cy="368" r="5" />
        <circle cx="150" cy="380" r="4" />
        <circle cx="520" cy="360" r="5" />
      </g>
    </svg>
  );
}