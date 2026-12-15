---
name: carevia-frontend-design
description: Use when designing or implementing Carevia frontend screens, design tokens, shared components, responsive layouts, and visual hierarchy.
---

# Carevia Frontend Design

1. Read `DESIGN_BRIEF.md` before making visual decisions.
2. Inspect the existing stack and reuse its conventions. Do not introduce a new framework without justification.
3. Build semantic design tokens before styling individual routes.
4. Design page composition and information hierarchy before tuning colors and shadows.
5. Distinguish patient-facing simplicity from staff-facing operational density.
6. Prefer purposeful layouts, readable typography, clear grouping, and consistent spacing over decorative cards.
7. Use real application data and existing interactions. Never replace functionality with mock UI.
8. Implement shared components where repeated patterns exist, but avoid over-abstraction.
9. Check desktop and mobile rendering in the browser.
10. Do not call a screen complete until its actual rendered output has been inspected.

Anti-patterns: generic dashboard templates, excessive cards, oversized empty containers, glassmorphism, neon accents, gradients without purpose, tiny metadata, pill-shaped everything, and color-only status.
