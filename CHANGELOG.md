# Carevia — Changelog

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
  3 system roles, 4 staff + 2 patient accounts, 5 demo appointments (incl. guest
  booking + cooldown-respecting pair), booking request, waitlist entry,
  testimonials, FAQ, clinic settings + opening hours. Demo password documented.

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