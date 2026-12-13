---
id: "034"
title: "Smooth streaming and viewer interactions"
type: "feature"
status: "done"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Feature] Smooth streaming and viewer interactions

## Description
Reduce renderer work during token streaming and remove avoidable layout shifts. Batch streamed text to animation frames, memoize stable Markdown and tool rows, schedule chat autoscroll on animation frames, and reserve scrollbar gutters in chat and Markdown preview.

## Acceptance Criteria
- [x] Token deltas are batched to one animation frame.
- [x] Markdown and tool rows avoid re-rendering when their props are unchanged.
- [x] Chat autoscroll is scheduled on animation frames.
- [x] Chat and Markdown preview reserve a stable scrollbar gutter.
- [x] Markdown images load lazily and decode asynchronously.
- [x] Typecheck, unit tests, build, and Electron E2E pass.
