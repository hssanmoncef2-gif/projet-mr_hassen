# Carevia

**Care made simple. / Des soins, en toute simplicité.**

Healthcare appointment-booking platform (school project). Local-first: works
entirely offline except optional SMTP email.

> Status: under construction — see `PROJECT_STATUS.md` and `NEXT_STEP.md`.

## Stack
- Frontend: Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui + Motion + next-intl (FR/EN)
- Backend: NestJS + TypeScript + REST + Swagger
- Database: PostgreSQL + Prisma ORM

## Quick start (development)
```bash
# 1. database (one-time, then start-db.sh whenever needed)
scripts/init-db.sh        # initializes ~/.local/share/carevia-pgdata, port 5433
scripts/start-db.sh       # starts the cluster

# 2. backend
cd backend && pnpm install && cp .env.example .env   # fill DB password from scripts/.pg-dev-password
pnpm prisma:migrate && pnpm seed && pnpm start:dev

# 3. frontend
cd frontend && pnpm install && pnpm dev
```

URLs: frontend http://localhost:3000 · API http://localhost:4000 · docs http://localhost:4000/docs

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