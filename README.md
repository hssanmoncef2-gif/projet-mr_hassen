# Carevia

**Care made simple. / Des soins, en toute simplicité.**

Healthcare appointment-booking platform (school project). Local-first: works
entirely offline except optional SMTP email. FR (default) / EN throughout,
light theme default + dark toggle.

> Status: feature-complete locally, test suite green (backend 27 unit +
> 22 e2e, frontend 9 Playwright browser tests). See `PROJECT_STATUS.md`,
> `TEST_REPORT.md`, `NEXT_STEP.md`.

## Stack
- Frontend: Next.js 16 (App Router, Cache Components) + TypeScript + Tailwind 4 + shadcn/ui + Motion + next-intl (FR/EN) + FullCalendar 7 (free)
- Backend: NestJS 12 + TypeScript + REST + Swagger + Prisma 7
- Database: PostgreSQL 18 + Prisma ORM (migration + exclusion constraints)

## Quick start (development)
```bash
# 1. database (one-time, then start-db.sh whenever needed)
scripts/init-db.sh        # initializes ~/.local/share/carevia-pgdata, port 5433
scripts/start-db.sh       # starts the cluster

# 2. backend
cd backend && pnpm install && cp .env.example .env   # fill DB password from scripts/.pg-dev-password
pnpm prisma:generate && pnpm prisma:deploy && pnpm seed && pnpm start:dev   # API on :4000, docs at /docs

# 3. frontend
cd frontend && pnpm install && pnpm dev              # web on :3000
```

### Production mode (local)
```bash
cd backend  && pnpm build && node dist/main.js       # :4000
cd frontend && pnpm build && pnpm start              # :3000
```

URLs: frontend http://localhost:3000 · API http://localhost:4000 · docs http://localhost:4000/docs

## Demo accounts

Use a fresh database. Set the seven distinct passwords listed in `backend/.env.example` in your private environment before running `pnpm seed`. Repeat runs preserve the existing demo. The seed creates the next Monday–Saturday schedule, four historical visits, a request and a waitlist entry.

| Role | Email | Login |
|---|---|---|
| Admin | moncefhssan@carevia-demo.local | /staff/login |
| Reception | medaziz@carevia-demo.local | /staff/login |
| Doctor | medalitrad@carevia-demo.local | /staff/login |
| Patients | ines, sami, yasmine, nabil @carevia-demo.local | /login |

Staff can record arrivals from the detail card of a confirmed appointment. See the [deployment guide](docs/deployment.md) for the hosted configuration and restore steps.

## Email
- No `SMTP_HOST` configured → **dev-capture mode**: emails are stored in the
  `EmailMessage` table (status `CAPTURED`) and logged — never sent, never
  faked as delivered. Inspect via the database.
- With `SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/MAIL_FROM` set → real
  delivery via nodemailer; outcome recorded as `SENT`/`FAILED`.
- Credentials live only in environment variables — never in code or git.

## Replacing placeholder images
Graceful fallbacks are built in (missing images render branded
placeholders). To use real images, drop files at these paths (documented
placeholders, same names):
```
frontend/public/images/hero/clinic-hero.jpg
frontend/public/images/doctors/doctor-1.jpg
frontend/public/images/doctors/doctor-2.jpg
frontend/public/images/services/general-medicine.jpg
frontend/public/images/services/dentistry.jpg
frontend/public/logos/carevia.png
```
Clinic name, logo URL, contact details and landing content are
admin-configurable from the dashboard (/admin → Clinique / Contenu vitrine)
without source edits.

## Tests
```bash
cd backend  && pnpm test && pnpm run test:e2e     # unit 27 + e2e 22 (incl. RBAC matrix)
cd frontend && pnpm build && pnpm lint            # type + lint gates
cd frontend && pnpm test:e2e                      # Playwright browser suite (needs both servers running)
```
Playwright runs guest booking, patient login, language toggle, staff login,
404 and mobile-viewport smoke against the local servers. Browser tests
create synthetic bookings in the database used by the API. Use an isolated test database for these runs. Set the same demo password variables for Playwright. For backend integration tests, point DATABASE_URL at a fresh carevia_test database, run pnpm prisma:deploy and pnpm seed:test, then run pnpm test:e2e.

## Repo layout
```
frontend/   Next.js app
backend/    NestJS API + Prisma
docs/       additional documentation
scripts/    db setup helpers (contain no committed secrets)
```

## Progress files
`PROJECT_STATUS.md` · `IMPLEMENTATION_PLAN.md` · `DECISIONS.md` · `CHANGELOG.md` · `TEST_REPORT.md` · `NEXT_STEP.md`

## Security notes
- Never commit `.env` files or `scripts/.pg-dev-password`.
- Synthetic demo data only; no real patient data.
- No payments, invoices, or medical records — by design.
- Authorization enforced on the backend (RBAC guards + exclusion
  constraints); the frontend mirror is UX only.

## Deployment (Phase 8 — pending user approval)
Target: frontend on Vercel (free), backend on Render, PostgreSQL on Render.
Preparation checklist lives in `NEXT_STEP.md`; nothing is deployed without
explicit approval. Free-tier limitations are not guaranteed by the
providers and must be re-verified before going live.