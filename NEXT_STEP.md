# NEXT_STEP

**Phase 4 — Frontend.** 4.1–4.5 DONE and committed (2026-12-15): design
system, i18n FR/EN, landing page, patient/staff auth UI, booking wizard
(`/book`, guest + patient paths; backend `POST /api/appointments/book`
added). `/appointments`, `/staff`, `/doctor`, `/admin` are temporary
`ComingSoon` placeholders — replace incrementally.

## Next task: 4.6 Patient dashboard

Replace the `/appointments` ComingSoon placeholder with the real patient
dashboard (spec §12):

- `GET /api/appointments/me` — upcoming/past lists with StatusBadge
  (PENDING/CONFIRMED/COMPLETED/CANCELLED/REJECTED/NO_SHOW colors exist)
- Cancel when permitted: `POST /api/appointments/:id/cancel` — surface
  deadline/reason errors from the API
- Reschedule when permitted: `PATCH /api/appointments/:id/reschedule`
  (pick new slot via GET /api/availability)
- Waitlist: join from cancellation flow / no-slot (`POST /api/waitlist/mine`
  — check backend waitlist controller for exact routes)
- Auth-gated: redirect guests to /login; FR/EN via existing locale setup
- Keep `export const instant = false`; API through `src/lib/api.ts`

Deferred follow-ups (from 4.5): dateOfBirth in booking schemas (Patient
column exists), "any available doctor" probe endpoint.

## Conventions (unchanged)
- All API calls through `frontend/src/lib/api.ts` (apiFetch handles errors).
- Server components fetch where possible; client components for interactivity.
- Cache Components rules: `export const instant = false` on cookie/locale
  dynamic pages; uncached fetch wrapped in `<Suspense>`.
- next-intl: `t()` for strings, `t.raw()` for array messages; namespace
  keys — root has `common|status|nav|auth|booking|appointments|landing`.
- No hardcoded demo data in UI — everything from the API.
- Run `pnpm build` + `pnpm lint` after each page group; fix immediately.

## Runtime prerequisites
- DB: `scripts/start-db.sh` (check: `pg_isready -h 127.0.0.1 -p 5433`)
- Backend: `cd backend && pnpm start:dev` (port 4000) — seed already applied
- Frontend: `cd frontend && pnpm dev` (port 3000)

## Later (order from IMPLEMENTATION_PLAN)
4.6 patient dashboard → 4.7 staff login wiring/role-aware layout →
4.8 staff calendar (FullCalendar 7 free core only) → 4.9 staff ops →
4.10 doctor calendar → 4.11 admin dashboard → 4.12 analytics.