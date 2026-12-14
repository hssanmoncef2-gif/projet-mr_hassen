# NEXT_STEP

**Phase 1 — Project foundation.**

1. Scaffold `backend/` with `@nestjs/cli` (pnpm, skip git).
2. Scaffold `frontend/` with `create-next-app` (TS, Tailwind, App Router, src dir, pnpm).
3. `prisma init` in backend pointing at `carevia_dev` (port 5433).
4. Create `.env` files + `.env.example`s (no secrets committed).
5. Add `GET /health` (DB ping) + Swagger to backend; verify with curl.
6. Frontend: verify dev server boots; minimal Carevia-branded layout.
7. Commit milestone "phase 1: foundation".

DB must be running: `scripts/start-db.sh` (already started this session).