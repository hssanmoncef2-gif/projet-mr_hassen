# NEXT_STEP

**Phase 4 — Frontend.** 4.1–4.4 DONE and committed (2026-12-15): design
system, i18n FR/EN, landing page, patient/staff auth UI. Build + lint green;
auth flows verified against the real backend with synthetic data (see
TEST_REPORT.md). `/appointments`, `/staff`, `/doctor`, `/admin` are temporary
`ComingSoon` placeholders — replace incrementally.

## Next task: 4.5 Booking wizard

Route: create `/book` (linked from header/footer CTA `nav.book` /
`common.bookNow`). Steps (spec §8):

1. Choose specialty/service (`GET /api/services`, `/api/specialties`)
2. Choose doctor or "any available" (`GET /api/doctors`)
3. Choose date
4. View available slots (`GET /api/availability` — returns slots with
   `available`/reason flags; show only genuinely available, disable rest)
5. Select slot
6. Patient info form — for guests: name/phone/email/DOB + optional
   "Enable additional information" checkbox (address, emergency contact,
   notes); for logged-in patients: prefill from `/api/auth/me`
7. Submit (`POST /api/appointments` guest path vs authenticated path)
8. Confirmation vs pending-approval message (per-service
   autoConfirm config); guests get a booking reference; offer "create
   account after guest booking"

Backend contract reference: `backend/src/appointments/` (schemas.ts for
DTOs), Swagger at :4000/docs. Guest booking must not require login.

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