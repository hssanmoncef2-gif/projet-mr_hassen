# NEXT_STEP

**Phase 4 — Frontend** (tasks 4.1–4.12). Phase 3 is COMPLETE and committed.

Backend API is fully functional (unit 24/24, e2e 16/16). Frontend foundation
exists: Next.js 16.5.1 scaffold, branded shell, design tokens, API client
(`frontend/src/lib/api.ts`), logo placeholder.

## Order of work

1. **4.1 Design system**: install shadcn/ui (`pnpm dlx shadcn@latest init`),
   Motion (`pnpm add motion`), full calendar lib decision below. Build glass
   components: Button/Card/Dialog/Input/Select/Badge(status colors)/Table.
   Status colors: PENDING=amber, CONFIRMED=teal, COMPLETED=slate,
   CANCELLED=gray, REJECTED=rose, NO_SHOW=orange.
2. **4.2 i18n**: next-intl (`pnpm add next-intl`), FR default + EN, messages
   in `frontend/messages/{fr,en}.json`, global toggle, persisted preference
   (cookie + user.language via PATCH /api/auth/me).
3. **4.3 Landing page**: hero, services, doctors, hours, contact, testimonials,
   FAQ, CTA — from `GET /api/landing` + `/api/specialties` + `/api/doctors` +
   `/api/clinic/public`. Image placeholders with fallbacks.
4. **4.4 Patient auth pages**: /login, /register, forgot/reset password,
   booking-reference lookup (POST /api/appointments/lookup).
5. **4.5 Booking wizard**: specialty → doctor → date → slots
   (GET /api/availability) → info form (additional-info checkbox) → confirm/
   pending message. Guest + patient paths.
6. **4.6 Patient dashboard**: /api/appointments/me, cancel (deadline errors
   surfaced), reschedule, waitlist join (POST /api/waitlist/mine), requests.
7. **4.7 Staff login** /staff/login + role-aware layout (permissions from
   /api/auth/me staff.permissions).
8. **4.8 Staff calendar**: FullCalendar 7 free core ONLY (dayGrid/timeGrid/
   interaction). Doctor-column resource view = custom view on the free API
   (NO premium plugins). Data from GET /api/appointments (filters), DnD →
   PATCH /api/appointments/:id/reschedule, conflict errors surfaced.
9. **4.9 Staff ops**: walk-ins, patients, approvals queue, requests queue,
   waitlist queue, audit view.
10. **4.10 Doctor calendar**: own appointments (filter by doctorId from
    /api/auth/me staff.doctorId).
11. **4.11 Admin dashboard**: settings, doctors/services/schedules, staff+
    roles, landing content, opening hours.
12. **4.12 Analytics page**: counts/workload/cancellations (aggregate from
    /api/appointments client-side or add a small /api/analytics endpoint).

## Conventions
- All API calls through `frontend/src/lib/api.ts` (apiFetch handles errors).
- Server components fetch where possible; client components for interactivity.
- Cache Components rules: uncached fetch components wrapped in <Suspense>.
- No hardcoded demo data in UI — everything from the API.
- Run `pnpm build` after each page group; fix TS/lint errors immediately.

## Runtime prerequisites
- DB: `scripts/start-db.sh` (check first: `pg_isready -h 127.0.0.1 -p 5433`)
- Backend: `cd backend && pnpm start:dev` (port 4000) — seed already applied
- Frontend: `cd frontend && pnpm dev` (port 3000)
---
## Progress log
- 2026-12-15: Phase 4.1–4.2 DONE — shadcn/ui (21 components), Carevia brand
  theme (light+dark, glass-panel utility, status color vars), next-intl FR/EN
  (cookie locale, LanguageToggle, ThemeToggle via next-themes), StatusBadge.
  Build green; runtime verified FR default + EN cookie.
- NOTE: every page needs `export const instant = false` (cookie locale =
  dynamic route under Cache Components).
- Next: 4.3 landing page (GET /api/landing + /api/specialties + /api/doctors
  + /api/clinic/public), then 4.4 auth pages.
