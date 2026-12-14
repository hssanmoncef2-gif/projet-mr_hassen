# Carevia — Changelog

## 2026-12-15 — Phase 0: Inspect and plan
- Inspected workspace (empty), toolchain (Node 24, pnpm 12, git 2.53, PG 18.7)
- Provisioned user-managed PostgreSQL 18 cluster on 127.0.0.1:5433
  (system cluster :5432 not manageable without sudo); DBs `carevia_dev`, `carevia_test`
- Verified package versions against npm registry; chose stable lines (Prisma 7, not 8-rc)
- Created progress files, .gitignore, scripts/init-db.sh, scripts/start-db.sh
- Initialized git repository