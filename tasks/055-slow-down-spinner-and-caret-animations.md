---
id: "055"
title: "Slow down spinner and caret animations"
type: "fix"
status: "in-progress"
created_at: "2026-12-18"
updated_at: "2026-12-18"
---

# [Fix] Slow down spinner and caret animations

## Description
Slow down the shared loading spinner and streaming caret animations across plan steps, reconnect notices, tool rows, explorer loading, composer staging, and marketplace actions, and keep rotation smooth.

## Acceptance Criteria
- [x] Shared `animate-spin-slow` utility rotates over 4 seconds instead of 2.2 seconds with centered transform origin, GPU hints, and linear timing.
- [x] Shared `animate-caret` pulse slows to 5.2 seconds with softer opacity range while keeping reduced-motion handling intact.
- [x] Every spinner consumer uses the shared `animate-spin-slow` utility, including plan active steps, reconnect notices, tool rows, file tree loading, composer staging, sync refresh, and marketplace loading states.
- [x] E2E asserts the computed spinner animation duration is 4s with linear timing.
- [x] Typecheck, unit tests, build, and Electron E2E pass.
- [x] Documentation updated.

## Context / Notes
- Target files: `src/renderer/src/styles/globals.css`, `tests/e2e/workspace.spec.ts`, `docs/prds/004-interface-design.md`, `README.md`.
- Shared utility change covers all existing spinner usages without component duplication.
- Spinner rotation changed from 2.2s to 4s; caret pulse changed from 3.2s to 5.2s with opacity range 1 to 0.35.
