---
id: "009"
title: "Blend Composer Into Chat Canvas and Widen Right Rail"
type: "ui"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [UI] Blend Composer Into Chat Canvas and Widen Right Rail

## Description
Remove the composer panel border and background so it merges with the chat canvas, add a transparent fade above the input, and widen the right chat rail for better reading.

## Acceptance Criteria
- [x] Composer outer area has no top border and no panel background
- [x] A transparent gradient fades messages above the composer
- [x] The prompt input keeps a single hairline border for affordance
- [x] Right chat rail widened from 380 px to 440 px
- [x] Interface PRD updated to match the new layout
- [x] Typecheck and Playwright end to end suite pass
- [x] Screenshots regenerated and reviewed
- [x] Rebuilt Debian package installed for local use

## Context / Notes
- Center chat keeps its 760 px reading measure
- The rail remains a fixed column with a 1 px left border
