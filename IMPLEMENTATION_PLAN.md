# Carevia — Implementation Plan

> Ordered tasks with dependencies. Work top-to-bottom; each task ends verifiable.
> Spec: master build instructions (Carevia). Progress files at repo root.

## Global constraints
- No paid services/dependencies. operational fixture data only. No secrets in git.
- All scheduling rules enforced server-side + DB-level.
- FR default language, EN supported everywhere (UI, emails, notifications).
- Backend authorization on every staff/patient route (guards, not just UI).

---

## Phase 1 — Project foundation
| # | Task | Depends on | Verify |
|---|------|-----------|--------|
| 1.1 | Scaffold `backend/` (NestJS 12, TS, pnpm, strict) | — | `pnpm test` runs, app boots |
| 1.2 | Scaffold `frontend/` (Next.js 16 App Router, TS, Tailwind 4, src/, `@/*`) | — | `pnpm build` passes |
| 1.3 | Prisma 7 init in backend; `DATABASE_URL` → local PG :5433 | 1.1 | `prisma validate` |
| 1.4 | Env files: `backend/.env` (gitignored) + `.env.example`; frontend `.env.local` + example | 1.1,1.2 | no secrets tracked (`git status`) |
| 1.5 | Backend `GET /health` (db ping) + Swagger at `/docs` | 1.1,1.3 | curl 200 |
| 1.6 | Frontend base layout: Carevia branding, FR/EN toggle stub, theme provider stub, glass UI shell tokens | 1.2 | dev server renders |
| 1.7 | FE↔BE comm: API client wrapper + CORS configured for localhost:3000 | 1.1,1.2 | fetch /health from frontend |
| 1.8 | Git milestone commit | all | clean log |

## Phase 2 — Database and backend domain
| # | Task | Depends on | Verify |
|---|------|-----------|--------|
| 2.1 | Prisma schema: User, StaffRole/Permission, Doctor, Specialty, Service, DoctorServiceDuration, WeeklySchedule, ScheduleException (break/holiday/block), Appointment, BookingRequest (no-slot), WaitlistEntry, Notification, AuditLog, ClinicSettings, LandingContent, Testimonial, FAQ | — | `prisma migrate dev` on carevia_dev |
| 2.2 | Raw SQL migration: unique index `(doctorId, startsAt)` + exclusion/overlap guards as needed | 2.1 | psql `\d` check |
| 2.3 | Synthetic seed script (clinic, 4 doctors, 3 specialties, 6 services, schedules, admin+staff+patient accounts, clinic appointments) — idempotent | 2.1 | seed runs twice cleanly |
| 2.4 | Auth module: patient register/login, staff login, JWT + httpOnly refresh, argon2id, rate limit, password reset (token hashed, expiring, email) | 2.1 | unit+integration tests |
| 2.5 | RBAC guards: `@Roles`, `@Permissions`, custom staff roles CRUD (admin) | 2.4 | tests: patient can't hit staff routes |
| 2.6 | CRUD modules: doctors, specialties, services, schedules, patients (staff-managed), clinic settings, landing content | 2.1 | integration tests |
| 2.7 | Audit log service (append-only) wired into mutations | 2.6 | test row written |
| 2.8 | Swagger annotations on all modules | 2.6 | /docs renders |

## Phase 3 — Scheduling engine
| # | Task | Depends on | Verify |
|---|------|-----------|--------|
| 3.1 | Availability service: generate slots from weekly schedule − exceptions − booked; per doctor+service durations | 2.1 | unit tests across edge cases |
| 3.2 | Booking service: create appointment in transaction w/ per-doctor advisory lock; enforce overlap, cooldown (default 10 min, configurable), blocked periods; auto-confirm vs pending per service | 3.1 | tests: overlap rejected, cooldown enforced |
| 3.3 | Concurrency test: N simultaneous bookings for one slot → exactly 1 succeeds | 3.2 | test passes |
| 3.4 | Approve/reject/complete/cancel/no-show transitions + reschedule (validates target slot) + deadline rules (admin-configurable) | 3.2 | tests |
| 3.5 | Schedule exceptions admin: breaks, holidays, unavailable dates, temp changes, replacement shifts, emergency/meeting blocks | 2.6 | tests |
| 3.6 | Booking requests (no-slot): create, staff queue, offer alternatives, contact; never reserves | 2.6 | tests |
| 3.7 | Waitlist: join, match on cancellation, notify, claim w/ expiry + lock (single claimer), release expired | 3.4 | tests incl. double-claim race |

## Phase 4 — Frontend
| # | Task | Depends on | Verify |
|---|------|-----------|--------|
| 4.1 | Design system: shadcn/ui setup, glass tokens, light/dark, Motion primitives, logo + image placeholders w/ fallbacks | 1.6 | storybook-ish page / visual check |
| 4.2 | i18n wiring (next-intl, FR default, EN, persisted pref, global toggle) | 4.1 | switch language site-wide |
| 4.3 | Landing page (hero, services, doctors, hours, contact, testimonials, FAQ, CTA) from API content | 2.6,4.2 | renders seed data |
| 4.4 | Patient auth pages: /login, /register, password recovery; guest booking reference lookup | 2.4 | E2E happy path |
| 4.5 | Booking wizard: service → doctor → date → slots → info (optional extra-info checkbox) → confirm/pending message | 3.2,4.4 | E2E guest + patient |
| 4.6 | Patient dashboard: appointments, reschedule/cancel within rules, history | 3.4 | E2E |
| 4.7 | Staff login /staff/login + role-aware dashboards | 2.5 | tests |
| 4.8 | Staff calendar: FullCalendar free (day/week/month) + custom doctor-column resource view, DnD reschedule, conflict check, status colors, click details | 3.4,4.1 | E2E drag-reschedule |
| 4.9 | Staff ops: walk-ins, patient profiles, approvals queue, no-slot requests queue, waitlist mgmt, audit view | 2.6,3.6,3.7 | E2E |
| 4.10 | Doctor personal calendar (own appointments) | 3.4 | E2E |
| 4.11 | Admin dashboard: branding, landing content, doctors/services/schedules, staff+roles, rules (cooldown, deadlines, auto-confirm), waitlist+notification settings, hours/holidays | 2.6,3.x | E2E |
| 4.12 | Analytics page (counts, workload, cancellations/no-shows, growth, popular services) | 2.6 | renders |

## Phase 5 — Integrations
| # | Task | Verify |
|---|------|--------|
| 5.1 | Email module: nodemailer SMTP config; dev capture mode; templates FR/EN; events wired (confirm, pending, changes, cancel, 24h reminder) | dev-mode test shows captured email |
| 5.2 | Reminder scheduler: 24h-before job (interval-based cron in Nest) | test triggers |
| 5.3 | In-app notifications: SSE stream + bell UI | live update test |
| 5.4 | Admin-configurable notification settings honored | test |
| 5.5 | Image replacement docs + fallback verification | README section |

## Phase 6 — Testing and fixing
- Backend: `pnpm test` (unit) + integration suite vs carevia_test (fresh migrate+seed per run)
- Role permission matrix tests; guest booking; conflicts/cooldown; simultaneous bookings; cancel/reschedule; waitlist claim/expiry; email dev mode
- Playwright: 8 required journeys (spec §26) desktop + mobile viewport
- Fix all failures; record in TEST_REPORT.md

## Phase 7 — Final local verification
- Clean-clone procedure: init-db → migrate → seed → run both apps → verify journeys
- `git status` clean of secrets; README complete; TEST_REPORT final

## Phase 8 — Deployment prep (STOP: user approval required)
- Verify Vercel/Render free tiers; production env template; migrations plan; CORS; health endpoint; secure cookies
- Deploy only after explicit user approval