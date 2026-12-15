# Carevia Redesign — Route Checklist

Per the implementation playbook: one line per discovered route.
Status: ✅ complete (functionality preserved + new layout + rendered output
inspected), 🔧 complete pending re-inspection after latest changes, ❌ open.
Evidence = screenshots / probes inspected (see `progress.md`).

| Route | Role/permissions | Layout work | QA evidence | Status |
|---|---|---|---|---|
| `/` landing | public | warm hero + illustration, varied service cards, initials doctors, hours/contact cards | re-shot 2026-12-15 (desktop/mobile, light/dark) | ✅ |
| `/login` | public | auth card, forest CTA, rebranded logo | v10-login inspected | ✅ |
| `/register` | public | auth card pattern | sweep: no overflow, content rendered | ✅ |
| `/forgot-password` | public | auth card pattern | sweep | ✅ |
| `/reset-password` | public | auth card pattern | sweep + e2e-adjacent flows | ✅ |
| `/lookup` | public | auth card pattern | sweep | ✅ |
| `/book` | public/guest | stepper wizard, service cards | v5-book inspected; e2e guest booking | ✅ |
| `/appointments` | patient | sections + status chips; header wrap fix | v5-appointments + v10 mobile inspected | ✅ |
| `/staff/login` | public | auth card | e2e staff login test | ✅ |
| `/staff` | all staff | today panel + icon shortcuts | v6-staff-home inspected | ✅ |
| `/staff/calendar` | APPOINTMENTS_MANAGE | flagship rebuild: grouped labelled filter region (doctor + status), clinic-hours density, richer two-line chips, mobile agenda | filter region + two-line chips verified 2026-12-15: desktop light/dark, mobile agenda, filter interaction (pending 1 / confirmed 7 / doctor 6 chips), two-line chip on ≥60min event | ✅ |
| `/staff/approvals` | APPOINTMENTS_MANAGE | table/list + status actions | v5-approvals inspected | ✅ |
| `/staff/requests` | REQUESTS_MANAGE | request cards + lifecycle actions | v7-requests inspected; actions verified for OPEN/OFFERED | ✅ |
| `/staff/waitlist` | WAITLIST_MANAGE | entry rows + actions | v7-waitlist inspected | ✅ |
| `/staff/patients` | PATIENTS_MANAGE | search table + detail | re-swept 2026-12-15 | ✅ |
| `/staff/audit` | AUDIT_VIEW | dense log table | re-swept 2026-12-15 | ✅ |
| `/staff/analytics` | ANALYTICS_VIEW | charts + tables | re-swept + captured 2026-12-15 (admin role) | ✅ |
| `/admin` | ROLES/STAFF/SETTINGS_MANAGE | tabbed settings forms | v8-admin inspected | ✅ |
| `/doctor` | doctor role | locked calendar + day grid | re-swept + captured 2026-12-15; filter region correctly hidden when doctor-locked | ✅ |

## Cross-cutting checks
- Light + dark: landing, staff calendar (after filter region), staff overview, login inspected/re-shot 2026-12-15. ✅
- Mobile 375: landing, staff calendar (agenda), staff shell (sheet), patient dashboard inspected; header wrap fixed.
- Overflow sweep 17 routes × 375/1440: 0px after header fix.
- Tests: Playwright 9/9, backend unit 27/27, backend e2e 22/22, frontend build+lint green (re-run 2026-12-15 after filter region).
