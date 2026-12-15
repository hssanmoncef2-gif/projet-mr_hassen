---
name: carevia-visual-qa
description: Use after implementing Carevia UI changes to verify real browser rendering, route coverage, responsive behavior, and regression safety.
---

# Carevia Visual QA

A successful build is not proof of a successful redesign.

For each discovered route:
1. Verify the route loads for the correct role.
2. Inspect the actual rendered page in a browser.
3. Check desktop and mobile layouts.
4. Check light and dark themes.
5. Test primary actions, forms, filters, dialogs, and navigation.
6. Check loading, empty, error, disabled, and success states where applicable.
7. Check text size, contrast, alignment, density, and overflow.
8. Confirm existing API data and permissions still work.
9. Record evidence and issues in the route checklist.

Never mark a route visually verified if no screenshot or browser inspection was performed.

For the calendar, specifically inspect toolbar grouping, appointment legibility, overlap behavior, day/time alignment, useful density, and mobile agenda behavior.

Do not repeatedly inspect the same screenshot without a specific question. Track completed checks and unresolved issues.
