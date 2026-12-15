# CAREVIA — HANDOFF (for the design-refinement session)

Last updated: 2026-12-15 ~03:05 (Africa/Tunis). Project state: **Phases 0–7
complete and verified**; only Phase 8 (deployment) remains, blocked on
explicit user approval. **Pending user input: design examples** — the user
will send reference examples tomorrow describing the exact visual direction
they want; this handoff is the resume point for that work.

## 1. Resume instructions

1. Read this file, then `NEXT_STEP.md`, `PROJECT_STATUS.md`,
   `CHANGELOG.md`, `DECISIONS.md`, `.ai-memory/` (PLAN/PROGRESS/DECISIONS).
2. Master spec (authoritative for product rules): the recovered prompt file
   `CAREVIA_RESUME_MASTER_PROMPT.txt` lives at
   `/home/moncef-hssan/.dsh/attachments/v1/files/09/092fc8e823abfb2cfc0ff55871d6f7aa8ce8aa78b58efffe1d9ec2ab63f92273/`.
3. When the user sends their design examples: compare against the current
   design system (§3), list the deltas, confirm ambiguous points with one
   focused question, then implement as a token/utility-layer change (never
   rewrite components or touch functional code).

## 2. How to run (local)

```bash
bash scripts/start-db.sh                    # PostgreSQL 18 @ 127.0.0.1:5433
cd backend  && pnpm build && node dist/main.js    # API :4000 (docs /docs)
cd frontend && pnpm build && pnpm start           # web  :3000
```
- Demo logins (synthetic): admin/reception/doctor via `/staff/login`,
  patient via `/login` — all `*@carevia-demo.local` / `CareviaDemo123!`
  (admin@, reception@, amina.bensalah@, patient@).
- IMPORTANT: after `pnpm build`, RESTART `pnpm start` — a running prod
  server serves stale chunk hashes (pages render unstyled).
- Tests: backend `pnpm test` (27) + `pnpm run test:e2e` (22);
  frontend `pnpm build`, `pnpm lint`, `pnpm test:e2e` (Playwright 9).
- Visual self-review: headless chromium screenshots (script pattern in git
  history / previous sessions); compare light + dark.

## 3. Current design system ("Liquid Glass" v2, commit 6ce4c03)

All visual language lives in ONE file: `frontend/src/app/globals.css`.
- Tokens: `:root` / `.dark` (primary `#6d5ff0`, cyan `#22d3ee`, gradient
  tokens `--grad-primary`, `--grad-accent`, `--grad-soft`, glass
  `--glass/-border/-highlight/-shadow/-blur`, status colors kept semantic).
- Utilities: `glass-panel`, `glass-deep`, `btn-liquid`,
  `text-liquid-gradient`, `glass-soft`, `rise` (stagger via `--d`),
  `float-slow`, `aurora-orb-a/b`; reduced-motion kills all animation.
- Global layers: `AuroraBackground` (mounted in root layout, pure CSS),
  dialog overlay frost, FullCalendar restyle.
- Components consume tokens only (shadcn variable structure preserved):
  button default variant = `btn-liquid`; inputs tinted `bg-white/50`;
  auth shell = `glass-deep rise`; pages use `rise` on `<main>`.
- Screenshots of current state: `docs/design-screenshots/`
  (landing light/dark, login, book, patient dash, admin).

**To restyle tomorrow:** change tokens/utilities in `globals.css` first,
then component classes only where a page hardcodes colors (grep for
`bg-[var(--primary)]`, `rounded-full bg-`, etc.). Keep: status colors
semantic, contrast readable, responsive, reduced-motion safe.

## 4. Known limitations / deferred (documented, non-blocking)

- `dateOfBirth` not collected in booking schemas (Patient column exists).
- "Any available doctor" needs an availability-probe endpoint.
- Reminder cron runs only while the backend process is up.
- Phase 8 deployment (Vercel + Render) — requires explicit user approval;
  checklist in `NEXT_STEP.md`.

## 5. Ground rules (from master spec — still in force)

- Inspect before editing; never recreate existing modules; search first.
- Never break auth/APIs/DB/booking logic; no mockups replacing real data.
- Synthetic data only; never commit secrets or `.env` files.
- Ask before destructive/irreversible actions (DB resets, deploys).
- Keep progress docs truthful; update after each milestone.
- Terse user-facing replies; report commands + real results.