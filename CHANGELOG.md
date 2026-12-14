# Carevia — Changelog

## 2026-12-15 — Phase 1: Project foundation
### Backend (`backend/`)
- Scaffolded NestJS 12.0.1 (ESM, TypeScript strict, Vitest, oxlint) via @nestjs/cli
- Removed scaffold's optional `@nestjs/observe`/`@nestjs/mau` telemetry (external service)
- Added: @nestjs/config, @nestjs/swagger, @nestjs/terminus, prisma 7.10.1 (stable;
  `latest` tag points at 8.0.0-rc — avoided), @prisma/client, @prisma/adapter-pg, dotenv
- Prisma 7 init: new `prisma-client` generator → `src/generated/prisma` (gitignored);
  `prisma7.config.ts` loads `.env`
- `PrismaModule`/`PrismaService` (global, driver-adapter based)
- `HealthModule`: `GET /health` (Terminus) with real PostgreSQL ping — verified "up"
- `main.ts`: port 4000, global `/api` prefix (health/docs excluded), CORS for
  localhost:3000, Swagger at `/docs` — verified 200
- `.env` (gitignored) + `.env.example`; dev JWT secrets generated locally
- Removed scaffold sample controller/service; e2e test rewritten for `/health`
- Unit test added for DatabaseHealthIndicator (2 tests)
- pnpm 12 build approvals: `pnpm-workspace.yaml` `allowBuilds` (prisma, engines,
  esbuild; @scarf/scarf telemetry denied)

### Frontend (`frontend/`)
- Scaffolded Next.js 16.5.1 (App Router, src/, TS, Tailwind 4.3, ESLint) via create-next-app
- Branded root layout (Carevia metadata, `lang="fr"` default), Geist fonts kept
- `globals.css`: Carevia design tokens (soft teal, light bg, glass vars) + subtle gradients
- `public/logos/logo.svg` placeholder (replaceable; documented)
- `src/lib/api.ts`: API client (`API_BASE_URL`, `apiFetch`, `getApiHealth`)
- Foundation page: glass card, logo, bilingual tagline, live API/DB status chip
  (Suspense-wrapped per Cache Components rules)
- `.env.local` (gitignored) + `.env.example` (`NEXT_PUBLIC_API_URL`)

### Verification (all observed)
- `pnpm build` green in both apps
- Backend running: `/health` → `{"status":"ok","info":{"database":{"status":"up"}}}`,
  `/docs` → 200
- Frontend running :3000 → 200, renders brand, streamed chip shows "API connected · DB up"
- Backend unit tests 2/2 pass; e2e 1/1 pass

## 2026-12-15 — Phase 0: Inspect and plan
- Inspected workspace (empty), toolchain (Node 24, pnpm 12, git 2.53, PG 18.7)
- Provisioned user-managed PostgreSQL 18 cluster on 127.0.0.1:5433
  (system cluster :5432 not manageable without sudo); DBs `carevia_dev`, `carevia_test`
- Verified package versions against npm registry; chose stable lines (Prisma 7, not 8-rc)
- Created progress files, .gitignore, scripts/init-db.sh, scripts/start-db.sh
- Initialized git repository