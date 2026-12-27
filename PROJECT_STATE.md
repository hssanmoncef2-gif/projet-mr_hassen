# PROJECT_STATE — Carevia

Verified against the actual files on 2026-12-15 (session resume after context loss).
Supersedes nothing; complements `PROJECT_STATUS.md`, `NEXT_STEP.md`, `docs/redesign/*`.

## What this is
Carevia — healthcare appointment platform (FR/EN). Monorepo, pnpm workspaces, Node 24.

| Piece | Stack | Notes |
|---|---|---|
| `backend/` | NestJS 12, Prisma 7, PostgreSQL, JWT auth, Vitest | :4000, Swagger `/docs` |
| `frontend/` | Next.js 16.5.1 (App Router, src/), Tailwind 4.3, next-intl 4, FullCalendar 7 (free core), shadcn/ui, Sonner | :3000, `messages/en.json` + `fr.json` |
| DB | PG 18 user cluster 127.0.0.1:5433 (`scripts/start-db.sh`), `carevia_dev` / `carevia_test` | synthetic clinic data + seed |

Design system: **v4 "Ink & Brass"** (tokens in `frontend/src/app/globals.css`,
2026-12-15 late session) — porcelain canvas, petrol ink + brass, Fraunces
display / IBM Plex Sans body, flat bordered panels, ink staff rail, split auth
shell. Replaced v3 "warm editorial" (itself a replacement of v2 Liquid Glass);
v3→v4 change was structural (composition, type, chrome), not just tokens.
Original brief pack still at `docs/redesign/reference-pack/` (user re-uploaded
as zip; verified byte-identical to the extracted copy).

## Verified done (git history + docs + code)
- Phases 0–7 of the build complete and verified: auth (patient/staff, RBAC), booking
  wizard (guest+patient), patient dashboard, staff shell/calendar/ops queues, doctor
  calendar, admin, analytics, SMTP capture + reminder cron + bell, tests
  (backend 27 unit + 22 e2e, Playwright 9/9), README/TEST_REPORT. See `PROJECT_STATUS.md`.
- Redesign v3 ("warm editorial") committed through `209c7db`: design tokens, shell,
  landing, auth, book, patient dashboard, staff overview, calendar chips/legend/mobile
  agenda, approvals/requests/waitlist/admin visual pass, header wrap fix.
  Phase-by-phase record: `docs/redesign/progress.md`, route status: `docs/redesign/route-checklist.md` (untracked).

## Completed this session (2026-12-15 late) — redesign finish-out + v4 design pass
- **v4 "Ink & Brass" redesign implemented and verified** (22 frontend files):
  token/type/chrome overhaul per `CHANGELOG.md` entry; build + lint clean,
  Playwright 9/9; captures in gitignored `frontend/test-results/qa-v4/`
  (landing light/dark/mobile, split login, ink-rail staff calendar, patient,
  admin). Backend, APIs, schema, auth, permissions untouched.
- **Staff calendar filter region implemented** (`frontend/src/components/staff/
  staff-calendar.tsx`): labelled `role="group"` region with Doctor + Status selects
  (visible labels, `aria-labelledby`), status wired to the existing backend
  `status` query param on `GET /api/appointments` (no backend change); FullCalendar
  remount key includes the filter. i18n `calendar.filters|filterDoctor|filterStatus|
  allStatuses` in en+fr.
- **Two-line chips** for ≥60min timeGrid events using the previously orphaned
  `.cal-chip-col`/`.cal-chip-meta` CSS: line 1 = dot+time+patient, line 2 =
  status·doctor·service (status first so it never truncates away). Month bars and
  agenda rows stay single-line. Doctor-locked `/doctor` hides the filter region.
- **Verified**: build exit 0, lint 0 errors (fixed pre-existing unused-var warning in
  `qa-shots.mjs`), backend unit 27/27, e2e 22/22, Playwright 9/9; filter interaction
  probe (pending 1 / confirmed 7 / doctor-confirmed 6 chips, two-line chip present);
  captures for calendar desktop light/dark + mobile, landing, patients, audit,
  analytics, doctor (all in gitignored `frontend/test-results/qa-final/`).
- **Full logged-in route sweep** (20 routes × 5 identities: public, patient,
  reception, admin, doctor — one login per role, every route opened individually
  and screenshotted into gitignored `frontend/test-results/qa-sweep/`): all rendered
  with correct role-scoped headings; `/reset-password` opened with a real token from
  the dev-mail capture (form rendered; token not submitted). Only console noise: the
  intentional anonymous `/api/auth/refresh` session-restore probe (expected 401 when
  no refresh cookie; client catches it).
- **Docs synced**: `docs/redesign/route-checklist.md` (all 🔧 → ✅),
  `docs/redesign/progress.md` (all boxes checked), this file.
- Temporary QA data (one appointment extended to 75min) reverted in dev DB.

## Remaining (all non-blocking)
1. Phase 8 deployment — **requires explicit user approval**; not started.
2. Cosmetic follow-ups in `docs/redesign/progress.md` "Known remaining issues"
   (timeGrid today-column wash, sparse-panel emptiness, patient-dashboard plainness,
   service-name truncation on the chip meta line at 1440px).
3. `NEXT_STEP.md` follow-ups: `dateOfBirth` not collected in booking schemas;
   "any available doctor" probe endpoint; reminder cron is single-instance.

## Known follow-ups (documented, non-blocking — `NEXT_STEP.md`)
- `dateOfBirth` not collected in booking schemas; "any available doctor" probe missing;
  reminder cron runs only while backend process is up (single instance).
- Phase 8 deployment (Vercel/Render) **awaits explicit user approval** — do not deploy.

## Next steps
1. None pending for the redesign — it is complete and verified; commit this session's
   work (calendar filter region + docs + reference pack).
2. If the user wants more design polish: the cosmetic follow-ups above.
3. Phase 8 deployment only with explicit user approval.

## 2026-12-16 — v6 "Forest & Ivory" premium redesign (session 2)
- Design system swapped: tokens in `frontend/src/app/globals.css` (forest #164E41 /
  ivory #F7F6F0 / sage / brass palette, light + dark), fonts Outfit (display) +
  DM Sans (body) via next/font in `src/app/layout.tsx`.
- Glassmorphism utilities replaced with solid tonal surfaces; drifting blobs removed
  (static warm wash); btn-primary sweep removed; hairline borders + low warm shadows.
- Agenda (previous session): reference board blocks + floating detail card
  (`appointment-detail-card.tsx` replaced the modal dialog).
- Staff home: operational stat tiles (today/confirmed/pending/completed) from real
  `/api/appointments` data; two-column composition.
- Verification: `pnpm build` ✓, `tsc --noEmit` ✓, `pnpm lint` ✓, Playwright e2e 9/9 ✓
  (run against `pnpm start` production server — dev-tools button previously broke
  the guest-booking selector), Playwright screenshots desktop+mobile, FR locale.
- Frontend now served in PRODUCTION mode on :3000 (`pnpm start`), backend :4000,
  Postgres :5433.
- Caveat: repo has no Arabic locale (messages are fr/en only); RTL machinery
  (dir flip, logical properties, Noto Sans Arabic fallback) is in place and intact.
