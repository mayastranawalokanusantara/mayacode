---
id: "043"
title: "Align plan explanation with progress bar"
type: "fix"
status: "in-progress"
created_at: "2026-12-14"
updated_at: "2026-12-14"
---

# [Fix] Align plan explanation with progress bar

## Description
The plan explanation is indented like a checklist row but has no check icon, so it reads like a malformed plan step. Start it at the card content edge, aligned with the progress bar, and let it span the full card width.

## Acceptance Criteria
- [x] The explanation starts at the same left edge as the plan progress bar.
- [x] The explanation spans the full card content width.
- [x] The explanation remains visually distinct from checklist rows.
- [x] Sticky plan headers and step layout are unchanged.
- [x] Typecheck, unit tests, build, and Electron E2E pass with fresh screenshots.
