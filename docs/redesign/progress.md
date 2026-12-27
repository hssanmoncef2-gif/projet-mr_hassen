# Carevia Redesign — Progress

## Phase 0 — Audit ✅ (2026-12-15)
- [x] Stack/routing/styling/auth/DB/test audit → `audit.md`
- [x] Route + feature inventory (19 routes, nav map, capability matrix) → `feature-inventory.md`
- [x] Design system defined → `design-system.md`
- [x] Implementation plan → `implementation-plan.md`
- Risks flagged: FullCalendar hashed classes; utility blast radius; permission
  mirroring; dark-mode drift; Playwright selectors.

## Phase 2 — Design system foundations ✅
- [x] globals.css warm tokens + utility replacement
- [x] fonts (Source Sans 3) + remove aurora
- [x] button touch targets
- [x] primitives token check (button sizes; sheet for mobile nav)

## Phase 3 — Shared shell ✅
- [x] site-header (solid, rebranded CTA) / staff-shell (sheet menu mobile) / logo rebrand
- [x] auth-shell / bell / toggles visual pass (auth card verified in sweeps; bell +
  FR/EN + theme toggle coherent in header captures 2026-12-15)

## Phase 4 — Staff experience ✅
- [x] calendar: warm chips+bars, legend, toolbar, mobile listWeek agenda, status title
- [x] staff overview: today panel + icon shortcuts
- [x] approvals/requests/waitlist visual pass (actions verified for OPEN/OFFERED states)
- [x] admin tabs visual pass (forms + tables coherent)
- [x] staff-home, approvals, requests, waitlist, patients, audit, analytics, admin
  (second pass 2026-12-15: patients/audit/analytics re-swept + captured after the
  calendar filter region; others verified in v5–v8 sweeps)

## Phase 5 — Patient experience ✅
- [x] landing (warm hero illustration, icon/initials fallbacks, mobile clean)
- [x] auth forms / lookup (auth-shell card; entrance animation verified)
- [x] booking wizard stepper + service cards
- [x] patient dashboard sections + status chips

## Phase 6 — Integration ✅ (2026-12-15 run)
- [x] Playwright 9/9, backend unit 27/27, backend e2e 22/22

- [x] build + lint + backend tests + Playwright (re-run 2026-12-15 after the calendar
  filter region: build exit 0, lint 0 errors, unit 27/27, e2e 22/22, Playwright 9/9)

## Phase 7 — QA
- [x] sweep: landing (light/dark/mobile), staff overview/calendar/approvals/requests/waitlist, admin, login, patient dashboard (mobile)
- [x] fixed: mobile staff nav (sheet), mobile calendar agenda (listWeek), logo rebrand, QA settle timing
- [x] calendar filter region (labelled doctor + status group wired to API params) +
  two-line chips (≥60min: time+patient / status·doctor·service); verified via
  interaction probe (pending 1 / confirmed 7 / doctor 6 chips) + desktop/mobile,
  light/dark captures; doctor-locked calendar hides the filter region

## Phase 8 — Final review ✅ (2026-12-15)
- Cleanup done; known issues listed in final report.
- [x] cleanup + docs + report (2026-12-15 late session: filter region landed, suites
  re-run, checklist/progress synced, PROJECT_STATE.md written)

## Known remaining issues
- timeGrid today-column wash not visible (theme variable applies to dayGrid cells only); now-indicator + Today button carry the cue.
- Sparse panels (requests/waitlist) look empty with few clinic records — data-dependent, empty states present.
- Patient dashboard is functional but plainer than staff screens; future pass could add a next-appointment hero card.
- Service name can truncate on the two-line chip meta line at 1440px columns; full
  value always present via title attribute and the detail dialog.

## Notes
- Servers for verification: DB :5433 (`scripts/start-db.sh`), backend :4000
  (`backend: node dist/main.js`), frontend :3000 (`frontend: pnpm start`).
- Screenshot tooling: Playwright chromium available in frontend devDeps.