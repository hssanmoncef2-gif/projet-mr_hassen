/**
 * v7 "Editorial Forest & Ivory" hero motif: an abstract appointment card —
 * time slots, a confirmed pill, a care cross and a brass signal dot on
 * concentric rings — layered over soft tonal washes and a faint slot grid.
 * Pure inline SVG, decorative only (no text, so nothing to translate and it
 * mirrors safely under RTL).
 */
export function HeroIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 440"
      role="img"
      aria-hidden
      className={className}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="hero-wash" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--primary-soft)" />
          <stop offset="1" stopColor="var(--accent)" />
        </linearGradient>
      </defs>
      <rect width="640" height="440" fill="url(#hero-wash)" />
      {/* tonal depth circles */}
      <g fill="var(--primary)" opacity="0.1">
        <circle cx="560" cy="60" r="150" />
        <circle cx="40" cy="420" r="120" />
      </g>
      {/* faint slot grid — echoes the booking calendar */}
      <g stroke="var(--primary)" strokeWidth="1" opacity="0.12">
        <path d="M40 340 h120 M40 368 h120 M40 396 h120" />
        <path d="M480 340 h120 M480 368 h120 M480 396 h120" />
      </g>
      {/* concentric rings around the signal dot */}
      <g fill="none" stroke="var(--brass)" opacity="0.3">
        <circle cx="120" cy="150" r="26" />
        <circle cx="120" cy="150" r="42" opacity="0.6" />
        <circle cx="120" cy="150" r="58" opacity="0.3" />
      </g>
      {/* back card */}
      <rect x="92" y="78" width="330" height="250" rx="24" fill="var(--card)" opacity="0.55" />
      {/* main appointment card */}
      <g>
        <rect x="150" y="112" width="360" height="270" rx="24" fill="var(--card)" stroke="var(--border)" />
        <rect x="150" y="112" width="360" height="64" rx="24" fill="var(--primary)" />
        <rect x="150" y="150" width="360" height="26" fill="var(--primary)" />
        {/* care cross */}
        <g stroke="var(--primary-foreground)" strokeWidth="6" strokeLinecap="round">
          <path d="M190 132 v24 M178 144 h24" />
        </g>
        <rect x="224" y="136" width="120" height="10" rx="5" fill="var(--primary-foreground)" opacity="0.9" />
        <rect x="224" y="154" width="72" height="8" rx="4" fill="var(--primary-foreground)" opacity="0.55" />
        {/* slots */}
        <g>
          <rect x="178" y="200" width="96" height="40" rx="12" fill="var(--accent)" />
          <rect x="286" y="200" width="96" height="40" rx="12" fill="var(--primary)" />
          <rect x="394" y="200" width="88" height="40" rx="12" fill="var(--accent)" />
          <rect x="178" y="252" width="96" height="40" rx="12" fill="var(--accent)" />
          <rect x="286" y="252" width="96" height="40" rx="12" fill="var(--accent)" />
          <rect x="394" y="252" width="88" height="40" rx="12" fill="var(--accent)" />
          <rect x="302" y="216" width="64" height="8" rx="4" fill="var(--primary-foreground)" opacity="0.9" />
          <rect x="302" y="228" width="40" height="6" rx="3" fill="var(--primary-foreground)" opacity="0.5" />
        </g>
        {/* footer row */}
        <circle cx="198" cy="338" r="18" fill="var(--secondary)" />
        <rect x="226" y="326" width="110" height="9" rx="4.5" fill="var(--foreground)" opacity="0.7" />
        <rect x="226" y="342" width="76" height="7" rx="3.5" fill="var(--muted-foreground)" opacity="0.5" />
      </g>
      {/* confirmed pill */}
      <g>
        <rect x="402" y="68" width="150" height="46" rx="23" fill="var(--card)" stroke="var(--border)" />
        <circle cx="428" cy="91" r="11" fill="var(--status-confirmed-bg)" />
        <path d="M422 91 l5 5 l9 -10" fill="none" stroke="var(--status-confirmed)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="448" y="80" width="82" height="9" rx="4.5" fill="var(--foreground)" opacity="0.7" />
        <rect x="448" y="95" width="52" height="7" rx="3.5" fill="var(--muted-foreground)" opacity="0.5" />
      </g>
      {/* brass signal dot on the rings */}
      <circle cx="120" cy="150" r="14" fill="var(--brass)" />
      {/* editorial tick marks */}
      <g stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" opacity="0.35">
        <path d="M560 396 v16 M552 404 h16" />
      </g>
    </svg>
  );
}