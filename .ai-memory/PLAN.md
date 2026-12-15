# Carevia — PLAN (memory)
Master spec: CAREVIA_RESUME_MASTER_PROMPT.txt (recovery override + original spec).
Phases: 0 inspect ✅ · 1 foundation ✅ · 2 DB/backend ✅ · 3 scheduling ✅ ·
4 frontend (4.1–4.4 ✅; 4.5 booking wizard ← NEXT; 4.6 patient dash; 4.7 staff
layout; 4.8 staff calendar; 4.9 staff ops; 4.10 doctor cal; 4.11 admin; 4.12
analytics) · 5 integrations · 6 tests · 7 final verify · 8 deploy (needs user
approval).
Root progress docs: PROJECT_STATUS / NEXT_STEP / TEST_REPORT / CHANGELOG /
DECISIONS / IMPLEMENTATION_PLAN. Runtime: PG 127.0.0.1:5433 (scripts/start-db.sh),
backend :4000, frontend :3000, pnpm, Node 24.
