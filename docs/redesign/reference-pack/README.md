# Carevia Redesign Reference Pack

This pack is intended for the local DSH/Qwen coding agent working on the existing Carevia application.

## Contents
- `DESIGN_BRIEF.md` — agreed product direction and non-negotiable constraints.
- `IMPLEMENTATION_PLAYBOOK.md` — execution order and anti-loop rules.
- `references/ONLINE_RESOURCES.md` — curated, authoritative design and accessibility references.
- `references/SCREENSHOT_BASELINE.md` — what the supplied screenshots show and what must improve.
- `references/current-*.webp` — current Carevia screenshots supplied in the conversation; these are baseline/problem references, NOT target designs.
- `skills/` — three small project-specific skills for design implementation, inclusive UX, and visual QA.
- `prompts/START_HERE.md` — short instruction to give the agent after placing this pack in the project.

## How to use
1. Extract this ZIP into the Carevia project root (or a documentation/reference folder inside it).
2. Give the agent `prompts/START_HERE.md`.
3. Tell it to read `DESIGN_BRIEF.md`, `IMPLEMENTATION_PLAYBOOK.md`, and the three skill files.
4. Ask it to inspect the existing app and implement the redesign end-to-end.
5. The screenshots in `references/` show the current state only. Do not imitate their layout.

## Important
This pack does not contain the Carevia source code and does not change the project. It is guidance for the agent. Preserve the existing backend, data, APIs, authentication, permissions, routes, and business rules.
