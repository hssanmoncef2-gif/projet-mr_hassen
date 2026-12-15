# Carevia Redesign — Progress

## Phase 0 — Audit ✅ (2026-12-15)
- [x] Stack/routing/styling/auth/DB/test audit → `audit.md`
- [x] Route + feature inventory (19 routes, nav map, capability matrix) → `feature-inventory.md`
- [x] Design system defined → `design-system.md`
- [x] Implementation plan → `implementation-plan.md`
- Risks flagged: FullCalendar hashed classes; utility blast radius; permission
  mirroring; dark-mode drift; Playwright selectors.

## Phase 2 — Design system foundations ⏳
- [ ] globals.css warm tokens + utility replacement
- [ ] fonts (Source Sans 3) + remove aurora
- [ ] button touch targets
- [ ] primitives token check

## Phase 3 — Shared shell
- [ ] site-header / staff-shell / auth-shell / bell / toggles / status-badge

## Phase 4 — Staff experience
- [ ] calendar rebuild (header, filters, chips, mobile agenda)
- [ ] staff-home, approvals, requests, waitlist, patients, audit, analytics, admin

## Phase 5 — Patient experience
- [ ] landing, auth forms, lookup, booking wizard, patient dashboard

## Phase 6 — Integration
- [ ] build + lint + backend tests + Playwright

## Phase 7 — QA
- [ ] route × theme × viewport screenshot sweep + fixes

## Phase 8 — Final review
- [ ] cleanup + docs + report

## Notes
- Servers for verification: DB :5433 (`scripts/start-db.sh`), backend :4000
  (`backend: node dist/main.js`), frontend :3000 (`frontend: pnpm start`).
- Screenshot tooling: Playwright chromium available in frontend devDeps.