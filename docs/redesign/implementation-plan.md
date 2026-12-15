# Carevia Redesign — Implementation Plan

Stack stays: Next.js 16 App Router + Tailwind 4 + base-ui/shadcn-style
primitives + next-intl + next-themes; NestJS backend untouched.

## Phase 1 — Audit (DONE)
- docs/redesign/audit.md, feature-inventory.md written.

## Phase 2 — Design system foundations
- Rewrite `frontend/src/app/globals.css`: warm editorial tokens (light+dark),
  semantic status tokens (bg/fg/bar), replace glass/gradient utilities with
  surface utilities (same names to avoid touching 34 files), flat ivory body,
  warm calendar skin (tinted chips + left bars, moderate radii).
- `layout.tsx`: Source Sans 3 via next/font (replace Geist Sans; keep Geist
  Mono), remove `AuroraBackground`.
- `ui/button.tsx`: touch-target heights (36/32/44), radius 8.
- Check `ui/input.tsx`, `ui/card.tsx`, `ui/table.tsx`, `ui/dialog.tsx` for
  token alignment; adjust minimally.

## Phase 3 — Shared shell
- `site-header.tsx`: solid ivory header, hairline border, forest CTA.
- `staff-shell.tsx`: warm sidebar, active = primary-soft + terracotta
  indicator; permission logic untouched.
- `auth-shell.tsx`: calm centered card.
- `notifications-bell.tsx`, `language-toggle.tsx`, `theme-toggle.tsx`:
  icon-button styling via tokens.
- `status-badge.tsx`: dot + text badge from status tokens.
- `coming-soon.tsx`: verify no placeholder pages remain (grep usages).

## Phase 4 — Staff experience
- Calendar (high priority): header (title, range, prev/next, Today prominent,
  view switcher), doctor filter + status filter, tinted chips with left bar +
  doctor dot + time + patient (+ status word when ≥60min, always in title),
  overlap handling (FullCalendar default), detail dialog with permission-gated
  actions, mobile agenda view (timeGridDay + list fallback), today column
  wash, reduced chrome.
- Panels: staff-home (KPI row + panels), approvals, requests, waitlist,
  patients, audit, analytics: table/list patterns per design system; keep all
  actions + permission gates.
- Admin tabs: settings forms + CRUD tables.

## Phase 5 — Patient experience
- Landing: warm hero (no aurora/gradients), services/doctors/hours/FAQ/
  testimonial sections with real content + fallbacks.
- Login/register/forgot/reset/lookup: focused card forms, big inputs,
  meaningful errors.
- Booking wizard: calm stepper, large slot buttons, clear confirm/result.
- Patient dashboard: next-appointment hero + upcoming/history, status chips
  with text, confirm dialogs for cancel/reschedule.

## Phase 6 — Integration
- `pnpm build`, `pnpm lint`, backend `pnpm test` + `test:e2e`, frontend
  Playwright 9 tests. Fix regressions. No backend changes.

## Phase 7 — QA
- Playwright screenshot script: every route × (light/dark) × viewports
  375/768/1440. Inspect images, fix defects (spacing, contrast, overflow,
  focus rings, empty/loading states).

## Phase 8 — Final review
- Remove leftover glass/gradient/aurora references, dead CSS, unused i18n.
- Update docs (progress.md, README design section), commit per phase,
  completion report.

## Guardrails
- No backend/schema/migration changes. No new deps unless justified.
- Permissions, routes, forms, validations, i18n keys preserved; new labels
  added to both messages files.
- No mock data; all screens keep real API data.