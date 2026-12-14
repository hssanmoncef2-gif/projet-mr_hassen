# Carevia — Test Report

No application tests run yet (Phase 0 only).

## Environment checks performed (2026-12-15)
| Check | Result |
|---|---|
| node -v | v24.22.3 ✅ |
| pnpm -v | 12.21.0 ✅ |
| git --version | 2.53.0 ✅ |
| PostgreSQL binaries | 18.7 ✅ |
| User cluster start (port 5433) | ✅ started, `select version()` OK |
| DBs carevia_dev / carevia_test | ✅ created |
| npm registry | ✅ reachable (ping 295ms) |
| Docker | ❌ socket permission denied — not required |
| sudo / system cluster admin | ❌ blocked (no-new-privileges) — worked around via user cluster |

Results will be appended per phase as tests are actually run.