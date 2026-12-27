# Carevia — Frontend page manifest

All front-end (UI) routes of the Carevia application, with their source files.
Design system: v4 "Ink & Brass" (tokens in `src/app/globals.css`).

## Public / patient-facing

| # | Route | Source file | Purpose |
|---|-------|-------------|---------|
| 1 | `/` | `src/app/page.tsx` | Landing: hero, services, doctors, hours, contact, testimonials, FAQ |
| 2 | `/login` | `src/app/login/page.tsx` + `src/components/auth/login-form.tsx` | Patient sign in |
| 3 | `/register` | `src/app/register/page.tsx` + `src/components/auth/register-form.tsx` | Patient account creation |
| 4 | `/forgot-password` | `src/app/forgot-password/page.tsx` + `src/components/auth/forgot-form.tsx` | Password reset request |
| 5 | `/reset-password` | `src/app/reset-password/page.tsx` + `src/components/auth/reset-form.tsx` | Password reset with token |
| 6 | `/lookup` | `src/app/lookup/page.tsx` + `src/components/auth/lookup-form.tsx` | Appointment status lookup (anti-enumeration) |
| 7 | `/book` | `src/app/book/page.tsx` + `src/components/booking/booking-wizard.tsx` | Booking wizard (guest + patient paths) |
| 8 | `/appointments` | `src/app/appointments/page.tsx` + `src/components/appointments/patient-dashboard.tsx` | Patient dashboard |

## Staff / admin / doctor

| # | Route | Source file | Access |
|---|-------|-------------|--------|
| 9 | `/staff/login` | `src/app/staff/login/page.tsx` + `src/components/auth/staff-login-form.tsx` | Staff sign in |
| 10 | `/staff` | `src/app/staff/page.tsx` + `src/components/staff/staff-home.tsx` | All staff — overview |
| 11 | `/staff/calendar` | `src/app/staff/calendar/page.tsx` + `src/components/staff/staff-calendar.tsx` | APPOINTMENTS_MANAGE |
| 12 | `/staff/approvals` | `src/app/staff/approvals/page.tsx` + `src/components/staff/approvals-panel.tsx` | APPOINTMENTS_MANAGE |
| 13 | `/staff/requests` | `src/app/staff/requests/page.tsx` + `src/components/staff/requests-panel.tsx` | REQUESTS_MANAGE |
| 14 | `/staff/waitlist` | `src/app/staff/waitlist/page.tsx` + `src/components/staff/waitlist-panel.tsx` | WAITLIST_MANAGE |
| 15 | `/staff/patients` | `src/app/staff/patients/page.tsx` + `src/components/staff/patients-panel.tsx` | PATIENTS_MANAGE |
| 16 | `/staff/audit` | `src/app/staff/audit/page.tsx` + `src/components/staff/audit-panel.tsx` | AUDIT_VIEW |
| 17 | `/staff/analytics` | `src/app/staff/analytics/page.tsx` + `src/components/staff/analytics-panel.tsx` | ANALYTICS_VIEW |
| 18 | `/admin` | `src/app/admin/page.tsx` + `src/components/admin/*.tsx` | Admin permissions (clinic rules, staff, roles, doctors, services, landing) |
| 19 | `/doctor` | `src/app/doctor/page.tsx` + `src/components/staff/doctor-calendar-wrapper.tsx` | Doctor — locked personal calendar |
| 20 | `*` (404) | `src/app/not-found.tsx` | Unknown route |

## Shared UI (inside `src/`)

- `src/app/layout.tsx` — root layout, fonts (Fraunces + IBM Plex Sans), providers
- `src/app/globals.css` — design tokens (light + dark), utilities, calendar skin
- `src/components/site-header.tsx`, `site-footer.tsx` — public chrome
- `src/components/staff/staff-shell.tsx` — staff layout (ink rail, mobile sheet)
- `src/components/auth-shell.tsx` — split auth shell
- `src/components/status-badge.tsx`, `notifications-bell.tsx`, `language-toggle.tsx`,
  `theme-toggle.tsx`, `reveal.tsx`, `hero-illustration.tsx`, `coming-soon.tsx`
- `src/components/staff/appointment-detail-dialog.tsx`, `calendar-tabs.tsx`,
  `doctor-day-grid.tsx`
- `src/components/ui/*` — shadcn primitives (button, dialog, select, table, …)
- `src/lib/*` — API client, auth client, content helpers
- `src/i18n/*` + `messages/en.json`, `messages/fr.json` — FR/EN copy
- `public/logos`, `public/images` — brand and clinic imagery