# Carevia — Test Report

Results below were actually run and observed. Updated per phase.

## 2026-12-15 — Phase 3: scheduling engine

### Automated tests (final run)
| Suite | Command | Result |
|---|---|---|
| Backend unit | `pnpm test` | ✅ 24/24 (health 2, auth 12, slot math 10) |
| Backend e2e | `pnpm run test:e2e` | ✅ 16/16 (health 1, booking 11, waitlist+requests 4) |
| Build | `pnpm build` | ✅ exit 0 |

### Booking engine e2e (booking.e2e-spec.ts — 11 tests)
| Scenario | Result |
|---|---|
| Guest books auto-confirm service → CONFIRMED + 16-char reference | ✅ |
| Lookup by reference+email (correct/incorrect email) | ✅ |
| Approval-required service → PENDING | ✅ |
| Same slot twice → second rejected | ✅ |
| Cooldown: 0-min gap rejected, 30-min gap allowed | ✅ |
| Same time, different doctor → allowed | ✅ |
| **6 simultaneous bookings, one slot → exactly 1 winner, DB holds 1** | ✅ |
| Approve PENDING → CONFIRMED + notification row | ✅ |
| Terminal-state transition rejected | ✅ |
| Patient cancel: deadline OK future, other patient forbidden | ✅ |
| Past-time booking rejected; HTTP guest booking 201; public availability | ✅ |

### Waitlist + requests e2e (waitlist.e2e-spec.ts — 4 tests)
| Scenario | Result |
|---|---|
| Cancel → first eligible waiter NOTIFIED w/ token → claim → CONFIRMED appt | ✅ |
| Claim token single-use (reuse rejected) | ✅ |
| **Two simultaneous claims → exactly 1 winner** | ✅ |
| Overdue claim → EXPIRED, claim rejected | ✅ |
| Guest request → staff queue → OFFERED w/ note; no slot reserved; email lookup | ✅ |

### Live API verification (curl)
- Availability Dec 16 (seeded 10:00–10:30 + 10:40–10:55): 09:30 cooldown,
  10:00/10:30 booked, 11:00 cooldown, 11:30+ available — exact expected pattern ✅
- Lunch break slots marked unavailable ✅

### Issues found & fixed during Phase 3
- Stale Prisma client after schema change (regenerated)
- BookingRequests/Waitlist modules missing from AppModule imports array
- Parallel e2e specs sharing slots → separated slot calendars per spec
- `@HttpCode(200)` needed on lookup/claim POSTs

## 2026-12-15 — Phase 2 (part 2): domain APIs

### Automated tests
| Suite | Result |
|---|---|
| Backend unit `pnpm test` | ✅ 14/14 |
| Backend e2e `pnpm run test:e2e` | ✅ 1/1 |
| Build | ✅ exit 0 |

### Endpoint verification (curl, running API)
| Check | Result |
|---|---|
| `GET /clinic/public` without auth | ✅ 200; internal rules (cooldown etc.) NOT leaked |
| `GET /landing` without auth | ✅ 3 testimonials, 5 FAQ |
| `GET /patients` as patient | ✅ 403 |
| `GET /patients` as admin | ✅ 200 (total 3) |
| `GET /staff`, `GET /roles` as admin | ✅ roles: Administrateur(13), Médecin(2), Réception(5) |
| `GET /doctors/:id/schedule` | ✅ 6 weekly entries, 3 durations |
| `POST /schedule-exceptions` as admin | ✅ 201 |
| Audit trail after mutations | ✅ rows for specialty.created, schedule.exception_created |
| Smoke-test rows cleaned afterwards | ✅ DB back to seed baseline |

## 2026-12-15 — Phase 2 (part 1): schema, seed, auth

### Automated tests
| Suite | Command | Result |
|---|---|---|
| Backend unit | `pnpm test` | ✅ 14/14 (health 2, auth 12: rotate/reuse/expiry, login ok/wrong/type-separation, forgot known/unknown, reset expired/used/valid) |
| Backend e2e | `pnpm run test:e2e` | ✅ 1/1 (`/health` ok, DB up) |
| Build | `pnpm build` | ✅ exit 0 |
| Seed idempotency | `pnpm seed` ×2 | ✅ identical counts (6 users, 4 doctors, 6 services, 5 appointments) |

### DB-level constraint verification (psql)
| Scenario | Expected | Observed |
|---|---|---|
| Overlapping same-doctor booking | rejected | ✅ exclusion constraint `Appointment_no_overlap` |
| Back-to-back same doctor | allowed | ✅ |
| Same time, different doctor | allowed | ✅ |
| Overlap with CANCELLED appointment | allowed | ✅ |

### Auth flow verification (curl against running API)
| Step | Result |
|---|---|
| Patient register → user + accessToken + refresh cookie | ✅ |
| Patient login (seeded) | ✅ |
| Patient creds on staff login | ✅ 403 |
| Staff login (admin) → role + permissions | ✅ |
| `/auth/me` without token | ✅ 401 |
| Refresh rotation | ✅ 200, new cookie |
| Reuse of rotated cookie | ✅ 401 + family revoked |
| Forgot password | ✅ 202, email CAPTURED in DB with token |
| Reset password with token | ✅ 200 |
| Reset token reuse | ✅ 401 (single-use) |
| Session refresh after reset | ✅ 401 (revoked) |
| Rate limit (credential endpoints) | ✅ 429 after 5/min |

Note: login attempts during the rate-limit window returned 429 (working as
designed); E2E suites in Phase 6 will raise limits via test config.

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
## 2026-12-15 — Phase 4.3–4.4 resumed session (build fix + auth verification)

### Build / lint
| Check | Command | Result |
|---|---|---|
| Prod build (before fix) | `pnpm build` | ❌ Turbopack parse error `auth-client.ts:111` (JSX in `.ts`) |
| Prod build (after rename to `.tsx`) | `pnpm build` | ✅ exit 0, 12 routes |
| Lint (before) | `pnpm lint` | ❌ 2 errors + 1 warning |
| Lint (after) | `pnpm lint` | ✅ clean |

### Runtime pages (prod server :3000, `curl`)
`/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/lookup`,
`/staff/login`, `/appointments`, `/staff`, `/doctor`, `/admin` → 200;
unknown route → 404. Server log: 0 MISSING_MESSAGE / INVALID_MESSAGE after
namespace + `t.raw` fixes. FR content verified in HTML.

### Auth flows vs backend :4000 (operational fixture data only)
| Flow | Result |
|---|---|
| POST /api/auth/patient/register | ✅ 201 + accessToken |
| GET /api/auth/me (bearer) | ✅ 200 |
| POST /api/auth/refresh (httpOnly cookie) | ✅ 200 |
| POST /api/auth/logout | ✅ 200; refresh family revoked (access JWT valid until TTL — stateless design) |
| POST /api/auth/forgot-password | ✅ 202 `{ok:true}` (anti-enumeration); email captured in EmailMessage table (dev mode, never sent) |
| POST /api/auth/reset-password (token from captured mail) | ✅ 200; reuse → 401 |
| Login with reset password | ✅ 200 |
| POST /api/auth/staff/login (seeded admin) | ✅ 200 |
| Patient at /staff/login | ✅ rejected 403 |
| POST /api/appointments/lookup (unknown ref) | ✅ `{found:false}` (anti-enumeration, by design) |

### Notes
- SMTP not configured → dev capture mode; no email delivery claimed.
- Backend untouched this session; previous unit 24/24 + e2e 16/16 stand.

## 2026-12-15 — Phase 4.5 booking wizard

| Check | Command/Method | Result |
|---|---|---|
| Backend build + unit tests | `pnpm build`, `pnpm test` | ✅ 24/24 (new endpoint additive) |
| Frontend build + lint | `pnpm build`, `pnpm lint` | ✅ clean |
| `/book`, `/book?service=…` | `curl :3000` | ✅ 200, FR title rendered |
| Patient booking | `POST /api/appointments/book` (seeded patient) | ✅ 201 CONFIRMED + reference |
| Staff token on /book | same endpoint, staff JWT | ✅ 403 (RBAC) |
| Guest booking + additional info | `POST /api/appointments` | ✅ 201 CONFIRMED + reference |

Browser-level wizard walkthrough deferred to Phase 6 Playwright suite;
API contract + page render verified via curl.

## 2026-12-15 — Phase 5/6: full test pass (all observed)

### Backend
| Suite | Command | Result |
|---|---|---|
| Unit | `pnpm test` | ✅ 27/27 (incl. 3 reminder-window tests) |
| E2E (HTTP) | `pnpm run test:e2e` | ✅ 22/22 — app 1, booking 11, waitlist 4, RBAC matrix 6 |

RBAC matrix covers: unauthenticated 401s; patient own-data 200 / staff
data 403; reception ops 200 / audit+settings 403 / patient routes 403;
doctor own appointments 200 / patients+settings+staff 403; admin full 200.

### Frontend browser (Playwright, chromium headless)
| Spec | Result |
|---|---|
| guest-booking: wizard → reference | ✅ |
| journeys: patient login → dashboard + bell | ✅ |
| journeys: signed-out gate prompt | ✅ |
| journeys: language toggle FR→EN | ✅ |
| journeys: admin staff login → /admin | ✅ |
| journeys: 404 page | ✅ |
| mobile-smoke @375px: landing / book / login | ✅ 3 |

Total: 9/9 (`pnpm test:e2e` in `frontend/`).

### Bug fixes validated by tests
- Login forms didn't update AuthProvider session state (found by browser
  e2e) — fixed via `setSession`; re-verified green.
- SMTP not configured → dev capture remains the only local mail behavior;
  no delivery is claimed.

## 2026-12-15 — Phase 7 final verification (all observed)

| Check | Method | Result |
|---|---|---|
| Backend build + unit | `pnpm build`, `pnpm test` | ✅ 27/27 |
| Backend e2e (incl. RBAC matrix) | `pnpm run test:e2e` | ✅ 22/22 |
| Frontend build + lint | `pnpm build`, `pnpm lint` | ✅ clean |
| Frontend browser suite | `pnpm test:e2e` (Playwright) | ✅ 9/9 |
| Health endpoints | `curl :4000/health`, pages :3000 | ✅ DB up, pages 200 |
| Migrations | `prisma migrate status` | ✅ up to date (3 migrations) |
| Seed idempotency | `prisma db seed` ×2 | ✅ both runs clean |
| Secrets sweep | `git ls-files` + grep | ✅ only .env.example tracked; no secret patterns |

Cleanup note: 5 synthetic test-artifact appointments (smoke/e2e bookings
created during development, all `@carevia-e2e.local` /
`@carevia-verify.local` / smoke refs) were deleted from `carevia_dev`
because they blocked the seeded slots; seeded clinic data intact (5
appointments restored by seed).

MailService `MAIL_FROM` env var aligned with `.env.example` (SMTP_FROM
still accepted as fallback).
