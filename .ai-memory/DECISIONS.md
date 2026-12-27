# Carevia — DECISIONS (memory)
- JWT access token in localStorage + httpOnly refresh cookie; logout revokes
  refresh family; access JWT valid until TTL (stateless) — accepted design.
- Anti-enumeration: forgot-password → 202 {ok:true}; lookup → {found:false}.
- Dev mail capture → EmailMessage table (status CAPTURED), never "delivered".
- next-intl: root namespace; array messages need t.raw(); dynamic pages need
  `export const instant = false` (Cache Components).
- Calendar: FullCalendar 7 free core only (no premium plugins).
- operational fixture data only; no secrets in repo; deployment requires user approval.
