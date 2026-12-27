# Carevia — PROGRESS (memory)
2026-12-15 resumed after crash. Fixed failed FE build: auth-client.ts had JSX
→ renamed .tsx (root cause; Turbopack parse error). Fixed lint (theme-toggle
useSyncExternalStore, language-toggle cookie helper, unused specialties fetch)
and runtime i18n errors (not-found namespace; t.raw for dayNames array).
Build + lint green. Verified: 11 routes 200 + 404 route; auth flows vs real
API (register/me/refresh/logout/forgot/reset+reuse-401/staff-login/patient-
blocked-403/lookup-found:false). Committed 4.3+4.4. NOT done: booking wizard,
dashboards, calendar, admin, analytics, Phase 5–8. Placeholders /appointments
/staff /doctor /admin are ComingSoon only.

2026-12-15 (later): 4.5 booking wizard DONE. Backend additive endpoint
POST /api/appointments/book (patient, RBAC-tested 403 for staff). /book
wizard: service→doctor→date→slots→info→result, guest+patient paths, ?service
preselect, 409 race refetch, UTC-part slot formatting. Build/lint clean,
backend unit 24/24, guest+patient bookings 201 via curl. Deferred:
dateOfBirth wiring, any-doctor probe. Next: 4.6 patient dashboard
(/appointments placeholder).


2026-12-15 (later): Phases 4.7–4.12 + 5(part1) + 6 DONE. Staff shell +
calendar (FC7 free, v6 deps removed) + ops queues + doctor calendar +
admin dashboard (5 tabs) + analytics; SMTP delivery + reminder cron +
notification bell; login-form session bug fixed; tests: backend 27 unit +
22 e2e (RBAC matrix added), frontend Playwright 9/9. Next: Phase 7
verification → Phase 8 prep (deploy needs user approval).


2026-12-15 (final): Phase 7 DONE — final verification green (backend 27+22,
frontend build/lint + 9 Playwright), seed idempotent, migrations up to
date, secrets sweep clean, README rewritten (quick start, prod mode, clinic
accounts, images, tests, email modes, deployment pointer). Test-artifact
appointments cleaned from dev DB. Phase 8 prep done; actual deployment
awaits explicit user approval. Project complete pending deploy approval.


2026-12-15 (design): Liquid Glass v2 applied app-wide — tokens/utilities
(glass-panel v2, glass-deep, btn-liquid, text-liquid-gradient, rise,
aurora orbs), header overlap fixed via screenshot review, build+lint+9/9
Playwright green. Screenshots in docs/design-screenshots/. Committed.

2026-12-15 (late): Redesign finish-out DONE. Calendar filter region wired
(labelled Doctor+Status group → API doctorId/status params; i18n filters keys),
two-line chips ≥60min (time+patient / status·doctor·service) using the
previously orphaned .cal-chip-col CSS; doctor-locked /doctor hides filters.
Verified: build+lint clean, unit 27/27, e2e 22/22, Playwright 9/9, filter
interaction probe, captures in test-results/qa-final (gitignored). route-checklist
all ✅, progress.md all boxes, CHANGELOG v3 entry added, PROJECT_STATE.md written.
Temp QA appointment reverted in dev DB. Redesign COMPLETE; only Phase 8 deploy
awaits user approval.
