---
id: "048"
title: "Expose skill resources through load_skill"
type: "feature"
status: "in-progress"
created_at: "2026-12-17"
updated_at: "2026-12-17"
---

# [Feature] Expose skill resources through load_skill

## Description
Premium skills now ship references, templates, and scripts beside `SKILL.md`. Mayacode hides skill bodies from chat and confines `read_file` to the project root, so the agent cannot reach bundled skill resources. Extend `load_skill` to return the skill base directory and bundled file list, and accept an optional relative `file` path to read references or scripts inside that skill folder with path containment.

## Acceptance Criteria
- [ ] `load_skill` without `file` still returns `SKILL.md` plus a compact base directory and bundled file listing.
- [ ] `load_skill` with `file` reads a contained text resource inside the skill folder and rejects traversal, absolute paths, `.git`, binary files, and oversized files.
- [ ] Locked skills remain unreadable through both modes.
- [ ] Agent tool schema and instructions explain bundled file access.
- [ ] Unit tests, typecheck, and build pass; README and PRD contract updated.

## Context / Notes
- Target files: `src/main/agent/agenticway-loader.ts`, `src/main/agent/agent-tools.ts`, `src/main/agent/instructions.ts`, `tests/unit/platform.test.ts`, `README.md`, `docs/prds/003-agent-runtime.md`.
- Dependencies: None beyond existing Mayacode runtime.
