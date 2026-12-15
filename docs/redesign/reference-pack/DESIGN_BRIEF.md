# Carevia — Design Brief

## Product
Carevia is a healthcare web application with public/patient-facing pages and authenticated staff workflows. The same brand should connect both experiences, but their information architecture and density should reflect different tasks.

## Agreed direction
**Warm editorial healthcare.** Light theme by default, optional dark theme. Keep the Carevia name and identity; redesign the UI and experience around it.

The product should feel calm, human, trustworthy, clear, and professionally crafted. It must not resemble a generic AI-generated SaaS admin template.

## Visual principles
- Warm, restrained surfaces; avoid pure-white glare where a warm neutral is more comfortable.
- Deep forest green for primary actions and identity.
- Muted sage for supportive surfaces and secondary emphasis.
- Warm charcoal for text.
- Restrained terracotta only for occasional accent or carefully chosen status use.
- Strong typographic hierarchy; readable body text and labels.
- Consistent spacing, alignment, control heights, and component behavior.
- Subtle borders; shadows only when they clarify elevation.
- Moderate corner radii; avoid making every control a pill.
- Use real hierarchy and composition, not piles of cards.

### Suggested starting tokens (validate contrast before adoption)
- `--color-canvas: #F7F5EF`
- `--color-surface: #FFFFFF`
- `--color-primary: #234C3D`
- `--color-sage: #A8B9A2`
- `--color-text: #292E2A`
- `--color-accent: #C47C61`
These are starting values, not sacred values. Check contrast and adjust them.

## Two experiences, one system

### Patient/public
Optimize for reassurance and straightforward completion:
- Clear service and doctor discovery.
- Appointment booking and management.
- Clear appointment status and next steps.
- Profile, notifications, and existing patient functions.
- Plain language, clear forms, forgiving validation, and obvious actions.
- Mobile-first behavior for common patient tasks.

### Staff
Optimize for speed, scanning, and routine work:
- Dashboard and operational overview.
- Calendar and scheduling.
- Approvals and requests.
- Waiting list.
- Patient search and management.
- Statistics and all other existing staff routes.
- Readable data tables, useful filters, clear statuses, and predictable actions.

Do not assume the feature list above is exhaustive. Discover all existing routes and preserve all existing features.

## Calendar direction
The calendar is the current weakest screen and should be treated as a flagship workflow, not a recoloring exercise.

It needs:
- A unified toolbar with date navigation, Today, and view switching.
- Filters grouped in a clearly labelled region, not scattered metadata.
- Legible day columns and time rows.
- Appointment blocks large enough to show useful information.
- Proper overlap handling.
- Clear visual distinction between status and doctor.
- Appointment details in an accessible side panel or dialog when selected.
- Useful empty states and sensible working-hour density.
- Responsive day/agenda behavior on narrow screens.

Do not create artificial whitespace by stretching a sparse week across the entire viewport. Use sensible min/max widths, readable density, and a useful agenda/list alternative.

## Accessibility and inclusion
Aim for WCAG 2.2 AA. The interface must be usable by older adults and people with varied vision, motor, and cognitive needs:
- Body text generally around 16px, with comfortably readable metadata.
- Strong contrast and visible keyboard focus.
- Keyboard-operable controls.
- Semantic headings, labels, and landmarks.
- Status never communicated by color alone.
- Clear errors and confirmation messages.
- Touch targets with comfortable spacing.
- Reduced-motion support.
- Plain language.

## Dark theme
Light is default. Dark mode must be intentionally designed with semantic tokens, not a simple inversion. Test tables, calendar blocks, forms, dialogs, charts, focus, hover, and status colors in both themes.

## Non-negotiable preservation
Preserve backend logic, APIs, database schema and records, authentication, authorization, roles, permissions, routes, integrations, validations, language switching, and all working workflows. Do not replace real data with mocks. Do not perform destructive migrations or reset data. Avoid backend rewrites.
