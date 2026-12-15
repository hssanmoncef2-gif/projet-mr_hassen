/**
 * v4 "Ink & Brass" hero motif: clinical-editorial geometry — faint grid,
 * offset petrol block with a porcelain care cross, outlined square and a
 * single brass marker. Pure inline SVG, decorative, no photo, no washes.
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
      <g stroke="var(--border)" strokeWidth="1">
        <path d="M80 0 V420 M160 0 V420 M240 0 V420 M320 0 V420 M400 0 V420 M480 0 V420 M560 0 V420" />
        <path d="M0 70 H640 M0 140 H640 M0 210 H640 M0 280 H640 M0 350 H640" />
      </g>
      <rect
        x="120"
        y="128"
        width="240"
        height="240"
        rx="8"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="3"
        opacity="0.5"
      />
      <rect
        x="352"
        y="88"
        width="200"
        height="200"
        rx="8"
        fill="var(--primary)"
        opacity="0.94"
      />
      <g
        stroke="var(--primary-foreground)"
        strokeWidth="14"
        strokeLinecap="square"
      >
        <path d="M452 148 v 80 M412 188 h 80" />
      </g>
      <rect x="96" y="96" width="16" height="16" fill="var(--brass)" />
      <g fill="var(--primary)" opacity="0.7">
        <rect x="120" y="392" width="10" height="10" />
        <rect x="140" y="392" width="10" height="10" />
        <rect x="160" y="392" width="10" height="10" />
      </g>
    </svg>
  );
}