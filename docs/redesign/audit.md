# Carevia — Technical Audit (Phase 0)

Date: 2026-12-15 · Scope: whole repository (`backend/`, `frontend/`).

## 1. Stack

| Layer | Technology | Version |
|---|---|---|
| Frontend | Next.js (App Router, Cache Components, Turbopack) | 16.5.1 |
| UI primitives | shadcn-style components over `@base-ui/react` + `class-variance-authority` + Tailwind | Tailwind 4.3 |
| Fonts | `next/font/google` — Geist Sans + Geist Mono | — |
| Calendar | `@fullcalendar/react` (dayGrid + timeGrid + interaction) | 7.1.5 |
| i18n | `next-intl` (FR default / EN), messages in `frontend/messages/{fr,en}.json` | — |
| Theming | `next-themes` (class strategy, light default, persisted) | — |
| Toasts | `sonner` | — |
| Icons | `lucide-react` | 1.91.0 |
| Backend | NestJS (ESM) + Prisma 7 (driver adapter pg) + Zod | 12.0.1 / 7.10.1 |
| DB | PostgreSQL 18, dev cluster on 127.0.0.1:5433 (`carevia_dev`, `carevia_test`) | — |
| Tests | backend Vitest (unit + e2e), frontend Playwright (`frontend/e2e/`, 9 tests) | — |

## 2. Routing (frontend/src/app)

Public: `/` (landing), `/login`, `/register`, `/forgot-password`, `/reset-password`,
`/lookup`, `/book`, `/appointments` (patient dashboard).
Staff: `/staff/login`, `/staff` (overview), `/staff/calendar`, `/staff/approvals`,
`/staff/requests`, `/staff/waitlist`, `/staff/patients`, `/staff/audit`,
`/staff/analytics`, `/admin` (role-gated admin tabs: clinic, staff, doctors,
catalog, landing content).
Doctor: `/doctor` (locked calendar + day grid).
No `/patient/profile` route exists — patient self-service is limited to
dashboard + booking + lookup (see feature-inventory).

## 3. Styling system today ("Liquid Glass" v2)

`frontend/src/app/globals.css` defines CSS variables (light `:root`, dark `.dark`),
a Tailwind `@theme inline` mapping, and custom utilities: `glass-panel`,
`glass-deep`, `glass-soft`, `btn-liquid`, `text-liquid-gradient`, `rise`,
`aurora-orb-*`, plus a FullCalendar theming block ("Calendar — Liquid Glass
skin"). `AuroraBackground` is mounted in `layout.tsx`.
**Blast radius:** ~34 component files reference glass/gradient/aurora/reveal
utilities. Because they are utilities/variables (not inline styles), redefining
them in `globals.css` restyles the whole app at once; per-page fixes remain
needed for headers, nav, tables and the calendar chrome.

## 4. Auth, roles, permissions

- Backend: JWT access + rotating refresh (httpOnly cookie), reset via token.
- Frontend: access token in `localStorage` (`carevia_at`, `frontend/src/lib/auth-client.tsx`),
  refresh flow on 401, role-aware redirect after staff login
  (`staffDestination`: ROLES/STAFF/SETTINGS_MANAGE → `/admin`, doctorId → `/doctor`, else `/staff`).
- RBAC permissions enforced by Nest guards (frontend mirrors for UX only):
  `APPOINTMENTS_MANAGE`, `REQUESTS_MANAGE`, `WAITLIST_MANAGE`, `PATIENTS_MANAGE`,
  `AUDIT_VIEW`, `ANALYTICS_VIEW`, `ROLES_MANAGE`, `STAFF_MANAGE`, `SETTINGS_MANAGE`
  (used by `staff-shell.tsx` nav filtering and per-action gating).
- Roles in seed: admin, reception, doctor(s), patient (+ guest booking flow).

## 5. Data layer

Prisma models include User, StaffProfile, Patient, Doctor, Schedule/Slot,
Appointment (status machine + overlap exclusion constraint + advisory locks),
BookingRequest (requests flow), WaitlistEntry (claims/expiry), ServiceCatalog,
Notification, AuditLog, LandingContent/FAQ/Testimonials. API surface:
`/api/auth/*`, `/api/appointments/*` (book, me, staff, status, reschedule,
cancel, lookup), `/api/booking-requests/*`, `/api/patients/*`, `/api/doctors/*`
(+ manage, schedule), `/api/notifications/*`, `/api/landing/*`, `/api/catalog`,
`/api/schedules`, `/api/staff/*`, `/api/audit`, `/api/analytics`, `/api/health`.

## 6. Frontend patterns

- Data fetching: direct `apiFetch` in client components per screen (no global
  store); local `useState`/`useCallback`; toasts via sonner; skeletons exist
  (`ui/skeleton.tsx`) but are under-used.
- Forms: controlled inputs + Zod-free manual validation messages (i18n keys);
  booking wizard is multi-step client component.
- Loading/empty/error states: partially implemented per panel; several panels
  lack empty states.
- Responsive: staff sidebar collapses (sheet), tables mostly overflow on mobile
  (no card fallback), calendar lacks a mobile agenda view.

## 7. Known landmines / technical debt

1. **FullCalendar 7.1.5 ships hashed class names** (`fc-DC`, `fc-eN`…): the
   bundled classic theme CSS and any `.fc-*` selectors do not match. Theming
   must use `--fc-classic-*` CSS variables, the singular per-event `className`
   field, `eventContent`, and structural/`:has()` selectors. Current calendar
   skin (vivid gradient chips + legend) lives in `staff-calendar.tsx` +
   globals.css "Calendar" block.
2. Glassmorphism/aurora/purple gradients conflict with the new warm-editorial
   direction → replace utilities, remove `AuroraBackground`, drop
   `text-liquid-gradient`.
3. `status-badge.tsx` communicates status by color + text (text present ✓) but
   no icon/shape differentiation; calendar chips are color-only on the grid →
   add duration-conditional status word + title attribute.
4. Clinic passwords are synthetic and documented in README; `.env*` gitignored.
5. Reminder cron is single-process; not a redesign concern.
6. i18n: some UI strings hardcoded in French/English inside components
   (e.g. doctor names prefix "Dr."); keep behavior, move new labels into
   message files.

## 8. Significant risks for the redesign

1. Touching shared utilities (`btn-liquid`, `glass-panel`) restyles everything
   at once — regressions would be app-wide; mitigate by verifying every route
   after the token pass.
2. FullCalendar hashed classes limit CSS hooks; avoid depending on theme CSS.
3. Permission-gated actions must stay gated; nav filtering logic must be
   preserved exactly while restyling.
4. Dark mode must be designed, not inverted; many components use
   `color-mix`/opacity tricks that behave differently on dark surfaces.
5. Do not break the 9 Playwright tests (login selectors `#staff-email`,
   `#staff-password`, redirect expectations) or backend e2e.
6. No backend/schema changes are required by this redesign; avoid drift.