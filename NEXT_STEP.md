# NEXT_STEP

**Phases 0–6 complete.** Next: **Phase 7 — final local verification**, then
Phase 8 deployment prep (deploy only with explicit user approval).

## Phase 7 checklist
1. Clean-start procedure: `scripts/start-db.sh` → backend `pnpm build &&
   node dist/main.js` → frontend `pnpm build && pnpm start`; document in
   README (start-from-scratch incl. migrations + seed).
2. Re-run all suites: backend `pnpm test` + `pnpm run test:e2e`; frontend
   `pnpm build`, `pnpm lint`, `pnpm test:e2e` (Playwright).
3. Verify critical user journeys end-to-end (Playwright covers: guest
   booking, patient login, language toggle, staff login; spot-check staff
   calendar DnD + admin tabs manually in browser).
4. Verify migrations + seed are idempotent (`prisma migrate deploy`/`db
   seed` against carevia_dev without data loss).
5. Confirm no secrets committed: `.env*` gitignored, no credentials in repo
   (grep sweep), demo passwords are synthetic and documented.
6. Update README (replace-image guide, env vars, run instructions) and
   TEST_REPORT.
7. Commit + present concise completion report.

## Phase 8 (after user approval)
- Verify Vercel/Render free-tier limits; production env config;
  `.env.example` completeness; CORS; health endpoint; secure secrets;
  deployment README. Deploy frontend (Vercel) + backend (Render) + PG
  (Render). **Do not deploy without explicit user approval.**

## Known follow-ups (documented, non-blocking)
- dateOfBirth not collected in booking schemas (Patient column exists)
- "Any available doctor" needs an availability-probe endpoint
- Reminder cron runs only while the backend process is up (single instance)
