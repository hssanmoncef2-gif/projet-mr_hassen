# Carevia — Test Report

Results below were actually run and observed. Updated per phase.

## 2026-12-15 — Phase 1 verification

### Environment checks
| Check | Result |
|---|---|
| node -v | v24.22.3 ✅ |
| pnpm -v | 12.21.0 ✅ |
| git --version | 2.53.0 ✅ |
| PostgreSQL 18.7 user cluster :5433 | ✅ started, queries OK |
| DBs carevia_dev / carevia_test | ✅ created |
| npm registry | ✅ reachable |
| Docker / sudo | ❌ unavailable — not required |

### Backend
| Check | Command | Result |
|---|---|---|
| Type check + build | `pnpm build` | ✅ exit 0 |
| Unit tests | `pnpm test` | ✅ 2/2 passed (DatabaseHealthIndicator up/down) |
| E2E tests | `pnpm run test:e2e` | ✅ 1/1 passed (`/health` returns ok, DB up) |
| Runtime health | `curl :4000/health` | ✅ `{"status":"ok","info":{"database":{"status":"up"}}}` |
| Swagger | `curl -o /dev/null :4000/docs` | ✅ HTTP 200 |
| Prisma | `prisma validate` + `prisma generate` | ✅ valid, client generated |

### Frontend
| Check | Command | Result |
|---|---|---|
| Production build | `pnpm build` | ✅ Compiled + TypeScript clean; `/` = Partial Prerender |
| Runtime | `curl :3000/` | ✅ HTTP 200, brand rendered |
| FE→BE wiring | streamed status chip | ✅ "API connected · DB up" |

### Known issues / follow-ups
- E2E suite currently targets `carevia_dev` via `.env`; isolate to `carevia_test`
  in Phase 6 (planned).
- `pnpm test` requires at least one spec file (vitest exits 1 otherwise) — satisfied
  from Phase 1 onward.