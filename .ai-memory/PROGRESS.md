# Carevia — PROGRESS (memory)
2026-12-15 resumed after crash. Fixed failed FE build: auth-client.ts had JSX
→ renamed .tsx (root cause; Turbopack parse error). Fixed lint (theme-toggle
useSyncExternalStore, language-toggle cookie helper, unused specialties fetch)
and runtime i18n errors (not-found namespace; t.raw for dayNames array).
Build + lint green. Verified: 11 routes 200 + 404 route; auth flows vs real
API (register/me/refresh/logout/forgot/reset+reuse-401/staff-login/patient-
blocked-403/lookup-found:false). Committed 4.3+4.4. NOT done: booking wizard,
dashboards, calendar, admin, analytics, Phase 5–8. Placeholders /appointments
/staff /doctor /admin are ComingSoon only.
