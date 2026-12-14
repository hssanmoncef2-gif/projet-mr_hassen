# NEXT_STEP

**Phase 2 — Database and backend domain** (start with task 2.1).

1. Write the full Prisma schema in `backend/prisma/schema.prisma` (see
   IMPLEMENTATION_PLAN.md task 2.1 for the model list; DECISIONS.md for conventions).
2. `pnpm prisma:migrate` → initial migration on `carevia_dev`; inspect with psql.
3. Raw SQL migration for the overlap-prevention exclusion constraint
   (btree_gist, `@@` exclusion on doctor+time range) — task 2.2.
4. Synthetic seed script (idempotent) — task 2.3.
5. Then auth (2.4), RBAC (2.5), CRUD modules (2.6), audit (2.7), Swagger (2.8).

Prereqs: DB running (`scripts/start-db.sh` — already up this session).
Backend dev command: `cd backend && pnpm start:dev` (port 4000).
Frontend dev command: `cd frontend && pnpm dev` (port 3000).