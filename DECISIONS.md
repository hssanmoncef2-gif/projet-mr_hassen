# Carevia — Confirmed Decisions

Registry-verified versions (npm, 2026-12-15). Use stable lines; avoid pre-releases.

| Concern | Decision | Notes |
|---|---|---|
| Repo layout | Monorepo at workspace root: `frontend/`, `backend/`, `docs/`, `scripts/` | Per master spec §24; independent packages (no workspace tooling) to keep it simple |
| Frontend | Next.js 16.5.x (App Router), React 19.3.x, TypeScript, Tailwind CSS 4.3.x, shadcn/ui, Motion 15.x, next-intl 4.x | Scaffold with `create-next-app`; let tooling pin compatible sub-deps |
| Backend | NestJS 12.6.x, TypeScript, REST + Swagger (`@nestjs/swagger`) | `nest new` scaffold |
| ORM | Prisma 7.x stable (`prisma`/`@prisma/client` ^7) — **avoid 8.0.0-rc** | PG-specific constraints via raw SQL migrations where needed |
| Database (dev) | User-managed PostgreSQL 18 cluster, port **5433**, data `~/.local/share/carevia-pgdata`, user `carevia` | System cluster :5432 unusable (no sudo/no password). Start via `scripts/start-db.sh`. Prod = Render PostgreSQL |
| Database (prod) | Render PostgreSQL | Per spec §23 |
| Auth | Single backend auth system; one `User` model with `type: PATIENT\|STAFF`; separate endpoints `/auth/patient/*` and `/auth/staff/*`; **`@nestjs/jwt` access tokens (15 min) + opaque rotating refresh tokens (httpOnly cookie, sha256-stored, reuse detection)**; argon2id hashing; `@nestjs/throttler` rate limiting | Evaluated first-party `@nestjs/authentication` (session framework, own store contracts, memory store refuses production) — chose token strategy per spec §6 wording + existing RefreshToken/PasswordResetToken schema. Nest 12 `StandardSchemaValidationPipe` + Zod v4 for validation |
| Staff roles | DB-driven roles + granular permissions; admin can create custom roles | Spec §6/§21 |
| Guest booking | No account needed; booking gets cryptographically random reference (≥96 bits, base32); status lookup by reference + email | No predictable IDs (spec §8) |
| Calendar lib | FullCalendar 7.1.x **free core only** (dayGrid/timeGrid/interaction are MIT-free). Multi-doctor resource columns = custom view built on the free time-grid API. **No Premium plugins.** Fallback: custom dnd-kit week grid | Spec §16 forbids paid features; FullCalendar resource views are Premium, so custom view is required |
| Scheduling engine | Slot generation from weekly schedules − breaks/holidays/blocks; overlap+cooldown validated in DB transaction with per-doctor advisory lock + unique index on (doctor_id, starts_at) | Spec §9: server-side truth, race-safe |
| Cooldown | Default 10 min between same-doctor appointments; admin-configurable | Spec §9/§21 |
| Auto-confirm | Per-service flag `autoConfirm`; otherwise PENDING_APPROVAL | Spec §8 |
| Statuses | PENDING, CONFIRMED, COMPLETED, CANCELLED, REJECTED, NO_SHOW | Spec §11 + audit trail table |
| Waitlist | Entries with claim tokens + expiry (admin-configurable); claim via transaction/lock so one slot → one patient | Spec §14 |
| No-slot requests | Separate queue; never auto-creates appointments | Spec §13 |
| Email | nodemailer 10.x via SMTP env config; **dev mode** = capture/log emails (never pretends delivery) | Spec §18 |
| In-app notifications | `Notification` table + SSE endpoint for live updates; polling fallback | Spec §18 |
| i18n | next-intl on frontend (FR default, EN); backend sends locale-aware emails; preference persisted (user profile + localStorage) | Spec §19 |
| Theming | Light default + dark toggle; glassmorphism per spec §5/§20; Motion for subtle animation | |
| Secrets | `.env` gitignored; `.env.example` committed; dev DB password in `scripts/.pg-dev-password` (gitignored) | Spec §2/§23 |
| Data | Synthetic seed data only; no real patient data; no EMR/payments/finance | Spec §2/§17/§21 |
| Tests | Backend: Jest unit + supertest integration vs `carevia_test` DB. Frontend: Playwright E2E for critical journeys | Spec §4/§25 |
| Deployment | Vercel (frontend) + Render (backend+PG); prepared but **not executed** without user approval | Spec §23 |

## Open items (resolve in-phase, not blockers)
- Exact TS version compatible with both scaffolds → pin at scaffold time (Phase 1)
- In-app notification transport (SSE vs polling) → decide Phase 2, SSE preferred
- FullCalendar custom resource view feasibility spike → first task of Phase 4 calendar work

## Phase 3 decisions (scheduling engine)
- **Time convention**: all appointment times are clinic-local wall-clock stored
  as UTC-naive timestamps; the engine computes in UTC (deterministic across
  server timezones). Seeds build times in UTC to match.
- **Slot grid**: slots tile the working window from window start in
  `durationMin` steps (duration = DoctorServiceDuration override, else
  Service.defaultDurationMin). Off-grid times are not bookable.
- **Cooldown semantics**: no active appointment may start/end within
  ±cooldownMinutes of a candidate (default 10, admin-configurable); implemented
  as overlap against the cooldown-expanded window.
- **Race safety**: per-doctor `pg_advisory_xact_lock` inside the booking
  transaction serializes concurrent bookings; in-transaction overlap+cooldown
  re-checks are authoritative; the btree_gist exclusion constraint is the final
  DB-level guarantee. Verified: 6 simultaneous bookings → exactly 1 winner.
- **Replacement shifts**: doctor B covering doctor A on date D → A's query for
  D returns slots under B (the doctor actually present), `coveredBy` exposed;
  optional hour override on the shift.
- **Statuses holding a slot**: PENDING, CONFIRMED, COMPLETED, NO_SHOW block
  the slot; CANCELLED and REJECTED release it (and trigger waitlist matching).
- **Reschedule**: status preserved (PENDING stays pending); patients reschedule
  time only within `rescheduleDeadlineHours`; staff may reassign doctor/service.
- **Waitlist matching**: `appointment.slot_freed` event via @nestjs/event-emitter
  (avoids module circularity); first eligible WAITING entry (FIFO, flexible or
  matching doctor/service + preferred date) gets NOTIFIED + single-use claim
  token + expiry (`waitlistClaimExpiryMinutes`); claim re-validates the slot
  under lock; expiry swept lazily.
- **Booking reference**: 12 random bytes, base64url (96 bits), unique index;
  guest lookup requires reference AND matching email.
## 2026-12-15 — Design direction v2 (Liquid Glass)
- User-directed visual overhaul: Apple-inspired liquid glass, pastel
  violet/blue/cyan gradients, ambient aurora, elegant CSS motion.
- Implemented as token/utility layer over the existing shadcn variable
  structure — no component rewrites, no functional changes.
- Aurora background is a fixed CSS-only layer (no JS, no heavy deps);
  reduced-motion disables all animation.
- Signature moment limited to the hero (gradient headline + glow);
  everything else stays quiet per design review discipline.
