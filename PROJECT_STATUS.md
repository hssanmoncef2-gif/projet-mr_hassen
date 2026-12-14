# Carevia — Project Status

Last updated: 2026-12-15 (Phase 0 complete)

## Current phase
Phase 0 — Inspect and plan: **DONE**. Next: Phase 1 — Project foundation.

## Environment (verified 2026-12-15)
- Node v24.22.3, npm 11.19.1, pnpm 12.21.0, git 2.53.0
- PostgreSQL 18.7 installed (system cluster on :5432, not manageable without sudo)
- **Carevia dev DB**: user-managed PG18 cluster, 127.0.0.1:5433, user `carevia`,
  DBs `carevia_dev` + `carevia_test`, data dir `~/.local/share/carevia-pgdata`
- npm registry reachable; no Docker access (not needed)
- No paid services used

## Completed
- [x] Workspace inspected (was empty)
- [x] Toolchain verified (Node, pnpm, git, PostgreSQL 18)
- [x] Local PostgreSQL provisioned (user cluster, port 5433)
- [x] Package versions checked against npm registry (see DECISIONS.md)
- [x] Project plan + progress files created
- [x] Git repository initialized

## Remaining
- [ ] Phase 1 — frontend/backend scaffolds, Prisma, env, health checks
- [ ] Phase 2 — schema, migrations, seed, auth, core APIs
- [ ] Phase 3 — scheduling engine + race-condition tests
- [ ] Phase 4 — frontend UI (landing, booking, dashboards, calendar, admin)
- [ ] Phase 5 — email, i18n FR/EN, themes, integrations
- [ ] Phase 6 — full test suite + fixes
- [ ] Phase 7 — final local verification
- [ ] Phase 8 — deployment prep (requires user approval before deploying)

## Blockers
None. (Docker unavailable — irrelevant; PostgreSQL provisioned locally.)