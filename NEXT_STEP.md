# NEXT_STEP

**Phase 2 (part 2) — CRUD modules, audit, Swagger** (tasks 2.6–2.8).

Done so far in Phase 2: schema (2.1), overlap exclusion constraint (2.2, verified),
idempotent seed (2.3), auth + refresh/reset + rate limiting + guards (2.4, 2.5 partial).

Next tasks, in order:
1. **2.7 AuditService first** (append-only audit log) — CRUD modules will use it.
2. **2.6 CRUD modules** (each with integration tests):
   - `doctors` (list public + admin CRUD, schedule assignment)
   - `specialties` + `services` (public read, admin CRUD)
   - `schedules` (weekly + exceptions + replacement shifts, SCHEDULES_MANAGE)
   - `patients` (staff-managed patient directory, PATIENTS_MANAGE)
   - `staff` (admin creates staff accounts, assigns roles; ROLES_MANAGE/STAFF_MANAGE)
   - `settings` (clinic settings, opening hours, rules; SETTINGS_MANAGE)
   - `landing` (content, testimonials, FAQ; LANDING_MANAGE)
3. **2.8** Swagger annotations across modules (`@ApiTags`, `@ApiOperation`, DTO schemas).
4. Wire AuditService into all mutations.
5. Commit milestone "phase 2: backend domain APIs".

Conventions to follow:
- Guards: `@RequirePermissions(...)`, `@RequireUserType('STAFF')`, `@Public()` for
  public read endpoints (specialties/services/doctors list, health).
- Validation: Zod schemas + `@Body({ schema })` (see `src/auth/schemas.ts`).
- Never return `passwordHash`; use `toPublicUser` from `src/common/auth-user.ts`.
- Tests: unit specs beside code; integration via supertest against the app
  (DB: carevia_dev for now; carevia_test isolation in Phase 6).

Prereqs: DB running (`scripts/start-db.sh`). API dev: `cd backend && pnpm start:dev`.