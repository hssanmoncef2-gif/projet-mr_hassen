# Implementation Playbook

## Required workflow
1. **Bounded reconnaissance:** inspect package/config files, route definitions, app shell, shared styles, and route components. Do not recursively read generated directories or repeatedly read the same files.
2. **Feature map:** derive the route/feature list from the actual code. Record it in `docs/redesign/route-checklist.md`.
3. **Design tokens:** implement semantic tokens for color, typography, spacing, radii, borders, shadows, focus, and themes.
4. **Shared shell:** navigation, page container, headers, buttons, inputs, dialogs, tables, notifications, and theme switching.
5. **Staff workflows:** calendar first, then dashboard, approvals, requests, waiting list, patients, statistics, and every remaining discovered staff route.
6. **Patient/public workflows:** homepage, service discovery, doctor discovery, booking, appointment status/management, profile, and every remaining discovered patient route.
7. **Responsive and dark themes:** verify each route at mobile, tablet, laptop, and desktop widths.
8. **Regression and visual QA:** verify existing behavior, permissions, data, language switching, forms, empty/loading/error states, and actual browser rendering.
9. **Completion report:** list every route and its status; do not claim visual verification unless a rendered page was inspected.

## Anti-loop rules for the agent
- Never repeatedly read a file without a named unresolved question.
- Maintain an inspected-files list and route checklist.
- Read source files selectively; exclude `node_modules`, `vendor`, `dist`, `build`, caches, generated bundles, and `.git`.
- Do not spend the entire session producing plans. After a bounded audit, implement.
- Do not stop after the homepage or calendar. Finish every discovered route.
- If context is running low, save exact progress and resume from the checklist.
- Do not run destructive commands or database migrations.
- Do not invent routes, data, features, or backend behavior.

## Visual review protocol
For each major route:
- Open the real page in a browser.
- Inspect at least one desktop and one mobile viewport.
- Compare against the design brief, not against the old screenshot.
- Check hierarchy, density, alignment, typography, contrast, empty states, and responsive behavior.
- Fix problems before marking the route complete.

## Calendar acceptance checklist
- Toolbar is grouped and labels are separated correctly.
- Date range is prominent and understandable.
- Doctor/status filters are readable and usable.
- Time labels and day columns align.
- Appointment cards are legible at normal zoom.
- Overlapping events remain selectable and understandable.
- Empty periods do not dominate the page.
- Selection opens useful appointment details.
- Mobile uses a usable agenda/day layout rather than a squeezed seven-column grid.

## Completion gate
A route is complete only when its functionality is preserved, its new layout is implemented, and its actual rendering has been checked. Compilation alone is not completion.
