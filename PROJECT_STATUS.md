# Carevia — Project Status

Last updated: 2026-12-15 (Phase 1 complete)

## Current phase
Phases 0–6 **DONE**: backend (API, scheduling engine, auth/RBAC), full
frontend (landing, auth, booking wizard, patient dashboard, staff calendar
+ ops queues, doctor calendar, admin dashboard, analytics), notifications
(SMTP delivery, reminders, in-app bell), test suite (backend 27 unit +
22 e2e incl. RBAC matrix; frontend 9 Playwright browser tests).
Next: Phase 7 final local verification, then Phase 8 deployment prep
(deployment itself requires explicit user approval). `/appointments`, `/staff`, `/doctor`,
`/admin` are temporary ComingSoon placeholders, NOT finished dashboards.

## Environment (verified 2026-12-15)
- Node v24.22.3, pnpm 12.21.0, git 2.53.0, PostgreSQL 18.7
- **Carevia dev DB**: user-managed PG cluster, 127.0.0.1:5433, user `carevia`,
  DBs `carevia_dev` + `carevia_test`, data `~/.local/share/carevia-pgdata`
  (start with `scripts/start-db.sh`)
- Backend scaffold: NestJS 12.0.1 (ESM, Vitest, oxlint) + Prisma 7.10.1 (driver
  adapter `@prisma/adapter-pg`) + @nestjs/config/swagger/terminus
- Frontend scaffold: Next.js 16.5.1 (App Router, Cache Components, Tailwind 4.3)
- Both apps verified running: API :4000 (health + Swagger), web :3000 (branded
  shell + live API status chip)

## Completed
- [x] Phase 0: inspection, planning, DB provisioning, progress files, git init
- [x] Phase 1 tasks 1.1–1.7 (see IMPLEMENTATION_PLAN.md)
- [x] Phase 2 tasks 2.1–2.5: full schema, overlap exclusion constraint (verified),
      idempotent seed, auth (JWT + rotating refresh + reset), RBAC guards, rate limiting
- [x] Phase 2 tasks 2.6–2.8: audit module, catalog/schedules/people/clinic APIs,
      Swagger annotations — all curl-verified incl. permission matrix
- [x] Phase 3: availability engine, race-safe booking (advisory lock + exclusion
      constraint), cooldown, status transitions, reschedule, no-slot requests,
      waitlist with claims/expiry — unit 24/24, e2e 16/16
- [x] Tests: backend unit 24/24, e2e 16/16; frontend build green; runtime wiring verified

## Remaining
- Phase 8: actual deployment — blocked on user approval
- [x] Phase 4 — frontend UI (all page groups; placeholders replaced)
- [x] Phase 5 — email (SMTP + dev capture), reminders, in-app notifications,
      i18n FR/EN, themes, image fallbacks
- [x] Phase 6 — unit + e2e + RBAC + Playwright browser tests, all green
- [x] Phase 7 — final local verification: clean-start README, all suites
      re-run green (backend 27 unit + 22 e2e; frontend build/lint + 9
      Playwright), seed idempotent (2×), migrations up to date (3), no
      secrets tracked, clinic dataset restored after test-artifact cleanup
- [x] Phase 8 prep — .env.example complete (both apps), CORS + health +
      deployment README sections done. **Deployment itself pending explicit
      user approval** (Vercel + Render + Render PG).

## Blockers
None.

## Design
- Design system v2 "Liquid Glass" applied app-wide (see CHANGELOG +
  `docs/design-screenshots/`). Visual direction change is user-directed;
  functionality unchanged.

## Notes for later phases
- E2E tests currently run against `carevia_dev`; isolate to `carevia_test` in Phase 6.
- pnpm 12 build-script approvals live in `backend/pnpm-workspace.yaml` (`allowBuilds`).
- Next.js 16 Cache Components: uncached fetch components must be wrapped in
  `<Suspense>`; docs at `frontend/node_modules/next/dist/docs/`.
- NestJS 12: ESM-only (`.js` import suffixes), Vitest (`vi.fn()`), Terminus 12 is
  function-based health indicators. Docs: https://docs.nestjs.com/llms.txt