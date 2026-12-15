# Carevia — Feature Inventory (Phase 0)

Source of truth for the redesign: every feature below MUST survive.
Permissions shown are backend-enforced; frontend mirrors them for UX.

## Navigation map (today)

- **Public header** (`site-header.tsx`): logo + clinic name, anchors (#services,
  #doctors, #hours, #faq), notifications bell, language toggle (FR/EN), theme
  toggle, "Sign in" (`/login`), CTA "Book now" (`/book`).
- **Patient shell**: top header (same controls) + patient dashboard tabs.
- **Staff shell** (`staff-shell.tsx`): left sidebar, permission-filtered items:
  Overview `/staff` (all staff) · Calendar `/staff/calendar` (APPOINTMENTS_MANAGE)
  · Approvals `/staff/approvals` (APPOINTMENTS_MANAGE) · Requests
  `/staff/requests` (REQUESTS_MANAGE) · Waitlist `/staff/waitlist`
  (WAITLIST_MANAGE) · Patients `/staff/patients` (PATIENTS_MANAGE) · Audit
  `/staff/audit` (AUDIT_VIEW) · Analytics `/staff/analytics` (ANALYTICS_VIEW) ·
  Admin `/admin` (ROLES/STAFF/SETTINGS_MANAGE). Header: bell, lang, theme,
  user block, sign out. Mobile: sheet nav.
- **Doctor**: `/doctor` locked calendar + day grid.

## Routes

### `/` — Landing (public)
- Purpose: present clinic; convert to booking.
- Features: hero + CTA, services grid, doctors list, opening hours, FAQ
  accordion, testimonials, footer. Content from `/api/landing/*` (DB-backed,
  admin-editable). Image fallbacks exist.
- Actions: book CTA, login link, anchors.
- UI problems: aurora background + gradient hero text (old direction); heavy
  decorative washes; footer thin.
- Redesign: warm editorial hero (calm, trustworthy), real photos/illustration
  fallbacks, clear booking CTA, accessible accordion.

### `/login` — Patient sign-in (public)
- Features: email+password form, validation errors, link to register and
  forgot-password; on success redirect to `/appointments`.
- Data: `POST /api/auth/patient/login`.
- UI problems: auth shell with glass card; tiny helper text.
- Redesign: single focused card, big inputs, plain-language errors, clear
  primary button, links obvious.

### `/register` — Patient registration (public)
- Features: name/email/password/confirm form, Zod-less validation with
  meaningful messages; creates patient + logs in.
- Data: `POST /api/auth/patient/register`.
- Redesign: same card pattern; password rules visible; forgiving errors.

### `/forgot-password` + `/reset-password` (public)
- Features: request reset email (dev-capture mode note), reset with token.
- Data: `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`.
- Redesign: calm step UI, success confirmation states.

### `/lookup` — Appointment lookup by reference (public)
- Features: enter reference + email → see appointment details/status.
- Data: `POST /api/appointments/lookup`.
- Redesign: friendly result card with status badge; not-found state.

### `/book` — Booking wizard (public/guest)
- Features (preserve ALL steps): service → doctor (or "any available") →
  date/slot from live availability → patient info (guest or logged-in) →
  confirm → reference number result. No-slot path creates a booking request.
  Waitlist-aware where applicable.
- Data: `/api/landing` (catalog), `/api/doctors`, availability endpoint,
  `POST /api/appointments/book`, `POST /api/booking-requests`.
- UI problems: dense wizard, small touch targets on mobile.
- Redesign: calm stepper with clear current step, large slot buttons,
  reassuring copy, obvious confirm; validation inline.

### `/appointments` — Patient dashboard (patient)
- Features: upcoming appointments list (status badges, details dialog:
  view, reschedule, cancel with reason), past history, notification bell,
  sign out.
- Data: `/api/appointments/me`, status/reschedule/cancel endpoints.
- UI problems: list rows thin; empty states weak; no plain-language status
  explanations.
- Redesign: "Next appointment" hero card + upcoming/history sections,
  clear status chips with text, confirm dialogs for cancel/reschedule.

### `/staff/login` — Staff sign-in (public)
- Features: staff email/password; role-aware redirect (admin/doctor/staff).
- Data: `POST /api/auth/staff/login`.
- Redesign: same patient-login card quality; note "staff only".

### `/staff` — Staff overview (all staff)
- Features: KPI tiles (today's appointments, pending approvals, waitlist,
  requests), quick links, recent activity.
- Data: analytics-ish aggregates + lists.
- Redesign: compact KPI row + task-oriented panels; not oversized cards.

### `/staff/calendar` — Reception calendar (APPOINTMENTS_MANAGE)
- Features: week/day/month views, prev/next/today, doctor filter, drag-drop
  reschedule with conflict revert, click → detail dialog with status actions
  (approve/reject/complete/no-show/cancel per permission), status legend.
- Data: `/api/appointments?from&to&doctorId`, reschedule, status endpoints.
- UI problems (high priority): toolbar layout/labels, color-only status,
  cramped blocks, no mobile agenda.
- Redesign: clean header (title, range, prev/next, prominent Today, view
  switcher), doctor + status filters, readable blocks (patient, time, doctor,
  type), overlap handling, detail panel, mobile agenda/day view.

### `/staff/approvals` — Approvals queue (APPOINTMENTS_MANAGE)
- Features: pending appointments table with approve/reject/complete/no-show
  actions (permission-gated), filters, status badges.
- Data: `/api/appointments` + status endpoint.
- Redesign: readable table, sticky header, bulk-safe single actions with
  confirm for destructive, empty state.

### `/staff/requests` — Booking requests (REQUESTS_MANAGE)
- Features: no-slot booking requests list; offer slot / fulfill / close
  actions; waitlist conversion where applicable.
- Data: `/api/booking-requests*`.
- Redesign: list+detail panel pattern; clear request lifecycle labels.

### `/staff/waitlist` — Waitlist (WAITLIST_MANAGE)
- Features: entries with claim/expiry; offer to claimed patients; cancel.
- Data: waitlist endpoints (via booking-requests/appointments APIs).
- Redesign: status-aware list, expiry countdowns in plain language.

### `/staff/patients` — Patients (PATIENTS_MANAGE)
- Features: search/filter table, patient detail (contact, appointments
  history), edit contact info.
- Data: `/api/patients*`.
- Redesign: table with search; detail drawer/dialog; readable density.

### `/staff/audit` — Audit log (AUDIT_VIEW)
- Features: filterable audit entries (actor, action, entity, date).
- Data: audit endpoint.
- Redesign: dense readable table, monospace refs, date grouping.

### `/staff/analytics` — Analytics (ANALYTICS_VIEW)
- Features: charts (volume, status mix, doctor load), period selector.
- Data: analytics endpoint.
- Redesign: restrained chart palette from tokens; tables beside charts.

### `/admin` — Admin tabs (ROLES/STAFF/SETTINGS_MANAGE)
- Features: clinic settings, staff accounts + roles, doctors + schedules
  management, service catalog CRUD, landing content (FAQ/testimonials) CRUD.
- Data: doctors/manage, schedules, catalog, landing endpoints.
- Redesign: tabbed settings pages with forms + tables; consistent CRUD patterns.

### `/doctor` — Doctor dashboard (doctor role)
- Features: locked calendar (own appointments), day grid, status actions.
- Data: appointments filtered by doctorId.
- Redesign: same calendar components, personal header.

## Shared features (must survive)

- Notifications bell (unread count, mark read, mark all read).
- Language toggle FR/EN persisted via next-intl; all labels translated.
- Theme toggle light/dark persisted via next-themes (localStorage).
- Appointment status machine + badges (pending/confirmed/completed/cancelled/
  rejected/no-show + request statuses waiting/open/offered/fulfilled/closed).
- Auth session: access token + silent refresh + logout; role-aware redirects.
- Toast feedback (sonner) on every mutation.
- i18n message namespaces: common, nav, auth, landing, calendar, status,
  staff, admin, booking, etc.

## Capabilities matrix (roles × capabilities)

| Capability | Patient | Reception | Doctor | Admin |
|---|---|---|---|---|
| Book appointment (incl. guest) | ✓ | ✓ | ✓ | ✓ |
| View own appointments | ✓ | ✓ | ✓ | ✓ |
| Reschedule/cancel own | ✓ | ✓ | ✓ | ✓ |
| Manage all appointments (approve/reject/complete/no-show/cancel) | — | ✓ | own ✓ | ✓ |
| Handle booking requests | — | ✓ | — | ✓ |
| Manage waitlist | — | ✓ | — | ✓ |
| Manage patients | — | ✓ | view own patients ✓ | ✓ |
| View audit | — | — | — | ✓ |
| View analytics | — | — | own ✓ | ✓ |
| Manage staff/roles/settings | — | — | — | ✓ |
| Manage doctors/schedules/catalog/landing | — | — | — | ✓ |