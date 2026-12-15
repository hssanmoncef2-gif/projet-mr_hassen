# Carevia — HANDOFF
Last: 2026-12-15, phases 4.7–6 committed (staff/doctor/admin UI,
notifications, full test suite green). Next: Phase 7 final local
verification per NEXT_STEP.md checklist, then Phase 8 prep. Deploy ONLY
with explicit user approval. Services: PG :5433 (scripts/start-db.sh),
backend :4000 (node dist/main), frontend prod :3000 (pnpm start).
Commands: backend `pnpm test` / `pnpm run test:e2e`; frontend `pnpm build`
/ `pnpm lint` / `pnpm test:e2e`.
