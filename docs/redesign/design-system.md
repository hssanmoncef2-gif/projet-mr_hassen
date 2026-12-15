# Carevia Design System — "Warm Editorial Healthcare"

Replaces design system v2 ("Liquid Glass"). Same brand name, new visual
language: calm, warm, trustworthy; efficient for staff, reassuring for patients.

## 1. Color tokens (CSS variables in `globals.css`)

### Light
| Token | Value | Use |
|---|---|---|
| `--background` | `#F7F5EF` | warm ivory page background |
| `--surface` / `--card` | `#FFFFFF` | cards, panels, dialogs, tables |
| `--surface-2` | `#FBFAF5` | subtle nested panels, table stripes |
| `--foreground` | `#292E2A` | primary text (warm charcoal) |
| `--muted-foreground` | `#687066` | secondary text, metadata |
| `--border` | `#E5E1D6` | hairline borders |
| `--input` | `#D9D4C6` | input borders |
| `--primary` | `#234C3D` | forest green: primary actions, links, active nav |
| `--primary-foreground` | `#FBFAF6` | text on primary |
| `--primary-strong` | `#1B3B2F` | hover/active |
| `--primary-soft` | `#E7EDE5` | selected rows, info washes |
| `--secondary` | `#EFEBE0` | secondary buttons/chips |
| `--muted` | `#F1EEE6` | hovers, skeletons |
| `--accent` (terracotta) | `#C47C61` | sparing accent: today marker, highlights, charts |
| `--sage` | `#A8B9A2` | decorative dividers, illustration tones |
| `--destructive` | `#A93B2A` | errors, destructive actions |
| `--ring` | `#234C3D` | focus outline |
| Shadows | `0 1px 2px rgba(41,46,42,.05), 0 1px 3px rgba(41,46,42,.07)` | cards; elevated adds +2px blur/offset |

### Dark (designed, not inverted)
| Token | Value |
|---|---|
| `--background` | `#161A16` |
| `--card` / `--popover` | `#20261F` / `#262D25` |
| `--foreground` | `#ECEAE1` |
| `--muted-foreground` | `#A6AEA1` |
| `--border` / `--input` | `#343A32` / `#414840` |
| `--primary` | `#8FBFA3` (soft sage-green) with `--primary-foreground: #14231B` |
| `--primary-strong` | `#A5CFB6` |
| `--primary-soft` | `#25392E` |
| `--accent` | `#D99A80` |
| `--destructive` | `#E08B79` |
| `--ring` | `#8FBFA3` |

### Semantic status colors (appointments & requests)
Both themes: tinted background + strong foreground + 3px left bar; **never
color-only** (text label always present in badges/dialogs; calendar chips add
status word + title when space allows).

| Status | Light bg / fg / bar | Dark bg / fg / bar |
|---|---|---|
| pending | `#FBF3E1` / `#7A5312` / `#B07D2A` | `rgba(176,125,42,.20)` / `#E0B25F` / `#C99A45` |
| confirmed | `#E4EFE7` / `#234C3D` / `#2F6B4E` | `rgba(127,191,142,.18)` / `#9ED4B4` / `#7FBF8E` |
| completed | `#ECEAE3` / `#565D54` / `#6B7269` | `rgba(150,160,148,.18)` / `#BCC4B9` / `#9AA79A` |
| cancelled | `#F0EFEA` / `#6E736B` / `#9AA096` | `rgba(154,160,150,.15)` / `#AEB5AA` / `#8D958B` |
| rejected | `#F7E7E2` / `#8C2F1F` / `#A93B2A` | `rgba(224,139,121,.18)` / `#EBA493` / `#D98873` |
| no-show | `#F7EBDD` / `#7C4A16` / `#9A5B22` | `rgba(217,154,128,.18)` / `#E4B39A` / `#D99A80` |

### Feedback
success `#2F6B4E` / dark `#7FBF8E` · warning `#B07D2A` / dark `#D9A441` ·
error `#A93B2A` / dark `#E08B79` · info `#3E6C8E` / dark `#8FB8D4`.

## 2. Typography

- Family: **Source Sans 3** (humanist sans) via `next/font/google`; Geist Mono
  kept for references/IDs. Fallback stack preserved.
- Scale (desktop base 16px, line-height 1.6 body):
  - Page title: 1.75rem / 700 / -0.01em
  - Section title: 1.125rem / 650
  - Subheading: 0.95rem / 600
  - Body: 1rem / 400
  - Small / table: 0.875rem
  - Label: 0.875rem / 500
  - Helper / metadata: 0.8125rem, `--muted-foreground`
  - Floor: nothing below 0.75rem.
- Hierarchy via weight + spacing + color, not size jumps. No all-caps eyebrows.

## 3. Spacing, radius, elevation

- 4px base scale; section gaps 24px, page gutters 16/24/32 responsive.
- Radius: controls 8px (`--radius: 0.5rem`), cards 12px, chips 8px. No pills
  except status dots/badges.
- Elevation: level 0 border-only (tables, inline panels); level 1 card shadow;
  level 2 dialogs/popovers (soft, warm-tinted). No glass, no blur backdrops
  except modal overlays (`--overlay`).
- Motion: 150ms ease for hover/focus; entrance animations removed or reduced
  to a single subtle fade; `prefers-reduced-motion` respected everywhere.

## 4. Components

- **Buttons**: heights 36 (default) / 32 (sm) / 44 icon-only; variants:
  default = solid forest, outline = white + border, secondary = sand, ghost,
  destructive = soft red bg + red text, link. Radius 8. Focus-visible:
  2px ring + 2px offset in `--ring`.
- **Inputs**: white bg, 1px `--input` border, radius 8, height 40 (44 on
  mobile via `max-sm:`), label above (0.875rem/500), helper below, error text
  with icon (not color-only).
- **Tables**: surface bg, hairline row borders, header row `--surface-2` with
  0.75rem uppercase-free semibold labels; row hover `--muted`; sticky header
  in scroll containers; mobile: card stack fallback for key tables.
- **Cards/panels**: white, 1px border, radius 12, level-1 shadow; header row
  with title + actions; body padding 20/24.
- **Dialogs**: radius 12, level-2 shadow, overlay `--overlay`; focus trap +
  Esc (base-ui handles); destructive actions require AlertDialog confirm.
- **Status badges**: tinted pill (radius 999 allowed for badges), 3px dot +
  text label; never color-only.
- **Calendar**: see implementation-plan §Calendar.
- **Icons**: lucide-react only, 16px in controls / 20px in headers, stroke 2.

## 5. Navigation & IA

- Patient: top header (ivory, hairline border, no blur) with logo, anchors,
  bell, lang, theme, sign-in, Book CTA. Patient dashboard: simple horizontal
  tabs (Upcoming / History).
- Staff: left sidebar (surface bg, hairline right border); active item =
  `--primary-soft` bg + forest text + 3px terracotta left indicator; groups
  separated by hairlines; permission filtering unchanged. Mobile: sheet.
- Breadcrumbs not needed (single-level staff nav); page title + description
  header on every staff page.
- Active states obvious; keyboard focus always visible.

## 6. Themes

- Light default; dark designed per §1 (no inversion). next-themes class
  strategy + existing persistence; add inline script-free prevention:
  `suppressHydrationWarning` already set; theme applied before paint via
  next-themes default behavior.
- Charts, calendar chips, badges, tables, dialogs all token-driven so dark
  works app-wide.

## 7. Accessibility (WCAG 2.2 AA)

- Contrast ≥ 4.5:1 body, ≥ 3:1 UI boundaries (verified token pairs).
- Focus-visible rings everywhere; logical tab order; skip-to-content link.
- All icons have aria-labels or are decorative (`aria-hidden`).
- Forms: labels, `aria-describedby` errors, `aria-invalid`.
- Status never color-only (text labels + shapes).
- Touch targets ≥ 44px on mobile for primary actions.
- `prefers-reduced-motion`: disable entrance/hover transforms.
- Tables: proper `<th scope>`, caption where helpful.