# Carevia — Changelog

## 2026-12-15 — Design direction v4: Ink & Brass (clinical editorial)
- New visual identity replacing warm-editorial v3: cool porcelain canvas,
  deep petrol ink primary, restrained brass accent; Fraunces serif display
  over IBM Plex Sans body (Geist Mono kept for reference codes)
- Squared 6px geometry (`--radius` 0.375rem): flat bordered panels replace
  floating rounded cards; pills/segmented controls squared (avatars stay
  circular); status badges squared; new `band` + `btn-outline` utilities
- Staff shell: ink-petrol sidebar rail with brass active marker and serif
  wordmark; public header and staff topbar on canvas with hairline rule
- Auth: split shell — ink brand panel (serif statement, new i18n keys
  `auth.sideStatement/sideNote`) beside the flat form panel
- Landing: asymmetric hero (brass rule meta, oversized serif headline,
  geometric care-cross motif replacing the hills illustration), ruled
  two-column editorial services list with thumbnails, ink footer band
- Calendar skin retuned: squared chips, brass now-indicator and active-tab
  rule, petrol today tint; FullCalendar behavior untouched
- Dark theme re-tokened for the ink palette (semantic, not inversion)
- No backend, API, schema, auth, permission, or copy-structure changes;
  e2e selectors (roles/text/ids) untouched — Playwright 9/9 green,
  build + lint clean

## 2026-12-15 — Design direction v3: warm editorial (complete)
- Replaced the Liquid Glass palette with the "warm editorial healthcare"
  system per `docs/redesign/reference-pack/` (DESIGN_BRIEF): warm canvas,
  forest primary, sage support, charcoal text, restrained terracotta accent;
  Source Sans 3; tokens + utilities in `globals.css`
- Shared shell: solid site header with rebranded CTA, staff shell with mobile
  sheet menu, logo rebrand; public header wraps on narrow viewports
- Staff calendar flagship rebuild: grouped legend, clinic-hours density,
  mobile listWeek agenda, and (late session) a labelled filter region —
  Doctor + Status selects wired to the existing `GET /api/appointments`
  `doctorId`/`status` params (no backend change) — plus two-line chips for
  ≥60min events (time+patient / status·doctor·service); doctor-locked
  `/doctor` hides the filters
- Patient/public: warm landing hero + varied service cards, auth-card shell,
  booking wizard stepper, patient dashboard sections + status chips
- QA: route checklist in `docs/redesign/route-checklist.md` (all routes ✅),
  screenshots in gitignored `frontend/test-results/qa-final/`; suites re-run
  green — backend unit 27/27, e2e 22/22, Playwright 9/9, build+lint clean
- No backend, API, schema, auth, or permission changes

## 2026-12-15 — Design direction v2: Liquid Glass
- New design system ("Liquid Glass"): violet/indigo primary with cyan
  accents, pastel aurora background (pure-CSS drifting orbs, global
  layer), frosted glass surfaces v2 (blur+saturate, specular highlight,
  ambient shadow), gradient CTAs (`btn-liquid`), gradient display text
- Motion: lightweight CSS only — staggered `rise` entrances (pages,
  wizard, dashboard sections), dialog fade/zoom (existing), hover/active
  feedback on buttons; `prefers-reduced-motion` respected globally
- Applied across landing (hero gradient signature + glass pill eyebrow),
  auth shell (glass-deep card), booking wizard, patient dashboard,
  staff/doctor/admin shells, dialogs, inputs, FullCalendar restyle
- Header fixes found via screenshot review: brand/nav overlap at 1280px
  (shrink guards + login link moves to lg breakpoint)
- No functional changes: auth, APIs, booking logic, tests untouched —
  build+lint clean, Playwright 9/9 still green
- Screenshots in `docs/design-screenshots/`

## 2026-12-15 — Phase 5 (part 1) + Phase 6: notifications, SMTP, reminders, tests
### Phase 5 — integrations
- MailService: real SMTP delivery (nodemailer) when SMTP_HOST is set —
  SENT/FAILED recorded in EmailMessage; dev capture mode unchanged (no
  faked delivery)
- RemindersService: cron (*/15 min) appointment reminders at the
  admin-configurable lead (default 24h), deduplicated, notifyReminders
  toggle, FR/EN text; ScheduleModule registered
- NotificationsBell (public header + staff shell): unread badge, fr/en
  type labels, mark-read / mark-all-read
- Bug fix found by e2e: login/register/staff forms stored the token but
  never updated AuthProvider state (dashboards stayed gated until reload)
  — forms now use `setSession`; `postAndStoreSession` removed
### Phase 6 — testing
- Backend e2e `test/rbac.e2e-spec.ts`: full RBAC matrix over HTTP for
  patient/reception/doctor/admin + unauthenticated (401/403/200 per role)
- Frontend Playwright suite (`frontend/e2e/`, `pnpm test:e2e`):
  guest booking through the real wizard (reference issued), patient login
  → dashboard + bell, FR→EN toggle, admin staff login → /admin, 404 page,
  mobile (375px) smoke for landing/book/login
- Results: backend unit 27/27, backend e2e 22/22, frontend browser 9/9

## 2026-12-15 — Phase 4.6: patient dashboard
- `/appointments` placeholder replaced with the real patient dashboard
  (spec §12): upcoming/past appointment lists with StatusBadge, cancel with
  optional reason (server deadline errors surfaced), reschedule via live
  availability slot picker, waitlist entries + withdraw, no-slot requests
  list, join-waitlist and request-appointment forms (Base UI selects)
- StatusBadge extended: WAITING/OPEN/OFFERED/FULFILLED/CLOSED (+fr/en labels)
- 10 new `appointments.*` i18n keys (fr/en)
- Verified: build + lint clean; `/appointments` 200 (FR); API payloads match
  frontend types (me/waitlist/requests checked against seeded patient)

## 2026-12-15 — Phase 4.5: booking wizard
### Backend (additive)
- `POST /api/appointments/book` — authenticated patient booking (new
  `patientBookingSchema`; `@RequireUserType('PATIENT')`, throttled). Same
  race-safe `createBooking` engine as the guest path. Guest `POST
  /api/appointments` unchanged.
### Frontend
- `/book` wizard (`src/app/book/page.tsx` +
  `src/components/booking/booking-wizard.tsx`): service → doctor → date →
  slot → info → result. Guest path posts guest fields; signed-in patients
  post via `/book` and see their account summary. Optional "additional
  information" block (address / emergency contact / notes). `?service=` /
  `?doctor=` query preselect (landing CTA already links to `/book?service=…`).
- Slots formatted from UTC parts (times are clinic-local stored UTC-naive);
  unavailable slots disabled with break/booked/cooldown reasons; closed days
  and empty days message; 409 (slot taken) → back to grid + automatic
  refetch; success panel shows reference + lookup/register links.
- i18n: 11 new `booking.*` keys (fr + en).
### Deferred (documented)
- `dateOfBirth` collection: Patient model has the column but the booking
  engine schemas don't accept it — wire in Phase 5/6 with engine test updates.
- "Any available doctor" option: backend requires a concrete `doctorId`;
  needs an availability-probe endpoint before UI support.
### Verification (all observed)
- `pnpm build` + `pnpm lint` clean; backend `pnpm test` 24/24
- `/book` and `/book?service=…` → 200, FR title rendered
- Patient `POST /api/appointments/book` → 201 CONFIRMED + reference
  (staff token → 403); guest `POST /api/appointments` with additional info
  → 201 CONFIRMED + reference

## 2026-12-15 — Phase 4.3–4.4: landing page + patient/staff auth UI (resumed session)
### Recovery
- Resumed after DSH crash mid-Phase-4.4; frontend build was failing.
- Root cause (reproduced with full log): `src/lib/auth-client.ts` contained
  JSX but used the `.ts` extension → Turbopack parse error
  (`Expected '>', got 'ident'` at `AuthContext.Provider`). Fixed by renaming
  to `auth-client.tsx` (imports are extensionless, no other change).
### New (4.3 landing page)
- `src/app/page.tsx` landing: hero, services, doctors, opening hours,
  contact, testimonials, FAQ, CTA — all from API (`/api/landing`,
  `/api/services`, `/api/doctors`, `/api/clinic/public`), no hardcoded data
- `src/components/{site-header,site-footer,reveal}.tsx`, `src/lib/content.ts`
  (typed API helpers + image fallbacks), `public/images/` placeholders
- Removed unused `/api/specialties` fetch from landing (lint: unused var)
### New (4.4 auth UI)
- `src/lib/auth-client.tsx`: AuthProvider (session restore via access token
  or httpOnly refresh cookie), `useAuth`, `postAndStoreSession`
- `src/components/auth-shell.tsx` + forms: login, register, forgot, reset,
  staff-login, booking-reference lookup
- Routes: `/login`, `/register`, `/forgot-password`, `/reset-password`,
  `/lookup`, `/staff/login`; temporary `ComingSoon` placeholders at
  `/appointments`, `/staff`, `/doctor`, `/admin` (NOT finished dashboards)
### Fixes (lint + runtime i18n)
- `theme-toggle.tsx`: replaced `useEffect(setMounted)` with
  `useSyncExternalStore` (react-hooks/set-state-in-effect error)
- `language-toggle.tsx`: cookie write moved to module-level helper
  (react-hooks/immutability error)
- `not-found.tsx`: `nav.home` was looked up under `common` namespace →
  MISSING_MESSAGE; switched to root namespace
- `page.tsx` opening hours: `t("common.dayNames")` on an array message →
  INVALID_MESSAGE; now uses `t.raw("common.dayNames")`
### Verification (all observed)
- `pnpm build` green; `pnpm lint` clean (0 errors/warnings)
- Prod server :3000 — `/`, `/login`, `/register`, `/forgot-password`,
  `/reset-password`, `/lookup`, `/staff/login`, placeholders: 200;
  unknown route: 404; zero MISSING_MESSAGE/INVALID_MESSAGE in server log;
  FR content renders (day names, CTA)
- Auth flows vs real backend (operational fixture data, curl): register 201 +
  accessToken, `/me` 200, refresh via httpOnly cookie 200, logout 200
  (refresh family revoked; access JWT valid until TTL by design),
  forgot-password 202 `{ok:true}` (anti-enumeration) + email captured in
  dev mode, reset-password 200 → login with new password 200 → token reuse
  401, staff login (admin seed) 200, patient rejected at `/staff/login` 403,
  guest lookup returns `{found:false}` for unknown reference (by design)

## 2026-12-15 — Phase 3: Scheduling engine
### Availability engine (`src/appointments/`)
- `time.utils.ts`: UTC-naive clinic-time helpers + pure `computeDaySlots`
  (slot tiling, break/booked/cooldown marking) — 10 unit tests
- `AvailabilityService`: slots for doctor+service+date = weekly schedule −
  breaks − exceptions (holiday/unavailable/block/temp-change) − replacement
  shifts − clinic opening hours − booked slots ± cooldown; replacement shifts
  book under the covering doctor (`coveredBy` exposed); closed-day reasons
- `GET /api/availability` (public): verified live — lunch break blocked,
  booked/cooldown reasons correct against seeded data
### Booking engine
- `AppointmentsService.createBooking`: pre-validation + transaction with
  per-doctor `pg_advisory_xact_lock` + authoritative overlap & cooldown
  re-checks + DB exclusion constraint as final guard; crypto 96-bit booking
  reference; auto-confirm vs pending per service; audit + notifications
  (in-app + captured email)
- Guest booking `POST /api/appointments`, staff lookup by reference+email
  (no enumeration), staff walk-ins `POST /api/appointments/staff`
- Status transitions (approve/reject/complete/cancel/no-show) with a strict
  transition table, audit, notifications; patient self-cancel with
  admin-configurable deadline; reschedule (patient time-only w/ deadline,
  staff incl. doctor reassignment) re-validating the target slot
- `GET /api/appointments/me` (patient), staff list with filters, detail with
  ownership/staff access control
### No-slot requests (`src/requests/`)
- Guest + patient request creation, staff queue, offer/close/fulfill with
  staff note, guest status lookup by email; never reserves a slot
### Cancellation waitlist (`src/waitlist/`)
- Join (guest/patient, flexible or specific doctor/service, preferred dates);
  `appointment.slot_freed` event (Nest EventEmitter, no circular deps) matches
  the first eligible WAITING entry → NOTIFIED + claim token + expiry
  (admin-configurable) + email claim link; claim is transactional with
  advisory lock + conditional status transition (one winner) + slot
  re-validation; expiry sweep; staff queue + withdrawal
- Migration `waitlist_proposal` adds `WaitlistEntry.proposedStartsAt`
### Tests (all observed passing)
- Unit 24/24 (health 2, auth 12, slot math 10)
- E2E 16/16: booking (guest CONFIRMED, pending approval, overlap rejection,
  cooldown 0-min rejected/30-min allowed, parallel doctors, **6 simultaneous
  bookings → exactly 1 winner**, transitions + notifications, terminal-state
  protection, patient cancel deadline + ownership, past-time rejection, HTTP
  guest booking, public availability) + waitlist (match→notify→claim, token
  single-use, **double-claim race → 1 winner**, expiry, request queue flow)
### Fixes along the way
- Prisma client regeneration after schema change (stale client caused
  `proposedStartsAt` validation error)
- Module registration gap (BookingRequests/Waitlist missing from imports array)
- Parallel e2e specs colliding on shared slots → separated slot calendars
- POST endpoints returning 201 where 200 expected (`@HttpCode`)

## 2026-12-15 — Phase 2 (part 2): domain APIs, audit, Swagger basics

## 2026-12-15 — Phase 2 (part 2): domain APIs, audit, Swagger basics
### Modules (all with Zod validation, audit hooks, Swagger tags/summaries)
- `audit`: global AuditService (append-only, best-effort writes) +
  `GET /audit-logs` (AUDIT_VIEW; filters + pagination)
- `catalog`: specialties/services/doctors — public reads (@Public) +
  admin CRUD with referential-integrity guards (409 when services/appointments
  exist), Prisma error mapping (P2025→404, P2002→409, P2003→400)
- `schedules` (SCHEDULES_MANAGE): full doctor schedule view, weekly schedule
  replace (transactional), exceptions CRUD (holiday/unavailable/block/temp-change
  with minute-window validation), replacement shifts CRUD (self-replacement
  rejected, duplicate date+doctor → 409)
- `people`: patients search/detail/create/edit (PATIENTS_MANAGE, no hashes in
  responses), staff accounts create/update incl. role + doctor-login linking and
  password reset with session revocation (STAFF_MANAGE, self-deactivation
  blocked), custom roles CRUD (ROLES_MANAGE; system roles immutable)
- `clinic`: `GET /clinic/public` (landing info, internal rules NOT leaked),
  settings + 7-day opening hours (SETTINGS_MANAGE), landing content +
  testimonials + FAQ (LANDING_MANAGE), public `GET /landing`
### Verified (observed)
- Unit 14/14, e2e 1/1, builds green
- Curl matrix: public endpoints 200 without auth; patient→staff routes 403;
  admin CRUD 200/201; audit rows written for mutations; clinic/public leaks no
  internal rule fields
### Fixes along the way
- Zod v4: `.partial()` incompatible with refined schemas (exception update)
- pnpm 12 DI: PeopleModule must import AuthModule for TokensService

## 2026-12-15 — Phase 2 (part 1): schema, migrations, seed, auth

## 2026-12-15 — Phase 2 (part 1): schema, migrations, seed, auth
### Database
- Full Prisma schema (24 models): users (patient+staff), staff roles/permissions,
  specialties, services, doctors, per-doctor service durations, weekly schedules,
  schedule exceptions, replacement shifts, appointments, booking requests,
  waitlist, notifications, email log, audit log, clinic settings + opening hours,
  testimonials, FAQ, refresh + password-reset tokens
- Initial migration applied to `carevia_dev`
- SQL migration `overlap_guard`: btree_gist exclusion constraint prevents
  overlapping active appointments per doctor (half-open ranges; CANCELLED/REJECTED
  release slots). Verified: overlap rejected, back-to-back allowed, different
  doctors parallel OK, cancellation frees slot
- Idempotent synthetic seed (`pnpm seed`): 4 doctors, 4 specialties, 6 services,
  3 system roles, 4 staff + 2 patient accounts, 5 clinic appointments (incl. guest
  booking + cooldown-respecting pair), booking request, waitlist entry,
  testimonials, FAQ, clinic settings + opening hours. Clinic password documented.

### Auth (tasks 2.4 + guards of 2.5)
- `@nestjs/jwt` access tokens (15 min) + opaque rotating refresh tokens in
  httpOnly cookie (`carevia_refresh`, path-scoped `/api/auth`), sha256-stored,
  reuse detection revokes the token family
- argon2id password hashing; timing-equalized login (dummy hash)
- Endpoints: patient register/login, staff login, refresh, logout,
  forgot/reset password (single-use 1h tokens, sessions revoked on reset),
  GET/PATCH `/auth/me`
- Zod v4 request validation via Nest 12 `StandardSchemaValidationPipe`
- `@nestjs/throttler`: 120/min global; 5/min on credential endpoints (verified 429)
- Global guards: Throttler → JwtAuth (reloads user per request) → Authz
  (permission/role/user-type metadata, fail-closed)
- Patient cannot use staff login and vice versa (403) — verified
- Minimal MailService: dev capture mode stores emails in `EmailMessage`
  (CAPTURED) — never pretends delivery; SMTP arrives in Phase 5

### Verified (observed)
- Unit tests 14/14 (health 2, auth 12); e2e 1/1; builds green
- Curl-verified: register, both logins, type separation 403, 401 without token,
  refresh rotation + reuse rejection, forgot→captured email→reset→reuse rejected,
  session revocation after reset, rate limiting 429

## 2026-12-15 — Phase 1: Project foundation

## 2026-12-15 — Phase 1: Project foundation
### Backend (`backend/`)
- Scaffolded NestJS 12.0.1 (ESM, TypeScript strict, Vitest, oxlint) via @nestjs/cli
- Removed scaffold's optional `@nestjs/observe`/`@nestjs/mau` telemetry (external service)
- Added: @nestjs/config, @nestjs/swagger, @nestjs/terminus, prisma 7.10.1 (stable;
  `latest` tag points at 8.0.0-rc — avoided), @prisma/client, @prisma/adapter-pg, dotenv
- Prisma 7 init: new `prisma-client` generator → `src/generated/prisma` (gitignored);
  `prisma7.config.ts` loads `.env`
- `PrismaModule`/`PrismaService` (global, driver-adapter based)
- `HealthModule`: `GET /health` (Terminus) with real PostgreSQL ping — verified "up"
- `main.ts`: port 4000, global `/api` prefix (health/docs excluded), CORS for
  localhost:3000, Swagger at `/docs` — verified 200
- `.env` (gitignored) + `.env.example`; dev JWT secrets generated locally
- Removed scaffold sample controller/service; e2e test rewritten for `/health`
- Unit test added for DatabaseHealthIndicator (2 tests)
- pnpm 12 build approvals: `pnpm-workspace.yaml` `allowBuilds` (prisma, engines,
  esbuild; @scarf/scarf telemetry denied)

### Frontend (`frontend/`)
- Scaffolded Next.js 16.5.1 (App Router, src/, TS, Tailwind 4.3, ESLint) via create-next-app
- Branded root layout (Carevia metadata, `lang="fr"` default), Geist fonts kept
- `globals.css`: Carevia design tokens (soft teal, light bg, glass vars) + subtle gradients
- `public/logos/logo.svg` placeholder (replaceable; documented)
- `src/lib/api.ts`: API client (`API_BASE_URL`, `apiFetch`, `getApiHealth`)
- Foundation page: glass card, logo, bilingual tagline, live API/DB status chip
  (Suspense-wrapped per Cache Components rules)
- `.env.local` (gitignored) + `.env.example` (`NEXT_PUBLIC_API_URL`)

### Verification (all observed)
- `pnpm build` green in both apps
- Backend running: `/health` → `{"status":"ok","info":{"database":{"status":"up"}}}`,
  `/docs` → 200
- Frontend running :3000 → 200, renders brand, streamed chip shows "API connected · DB up"
- Backend unit tests 2/2 pass; e2e 1/1 pass

## 2026-12-15 — Phase 0: Inspect and plan
- Inspected workspace (empty), toolchain (Node 24, pnpm 12, git 2.53, PG 18.7)
- Provisioned user-managed PostgreSQL 18 cluster on 127.0.0.1:5433
  (system cluster :5432 not manageable without sudo); DBs `carevia_dev`, `carevia_test`
- Verified package versions against npm registry; chose stable lines (Prisma 7, not 8-rc)
- Created progress files, .gitignore, scripts/init-db.sh, scripts/start-db.sh
- Initialized git repository