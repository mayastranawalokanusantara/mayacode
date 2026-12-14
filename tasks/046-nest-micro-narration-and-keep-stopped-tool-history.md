---
id: "046"
title: "Nest micro narration and keep stopped tool history"
type: "fix"
status: "in-progress"
created_at: "2026-12-14"
updated_at: "2026-12-14"
---

# [Fix] Nest micro narration and keep stopped tool history

## Description
Intermediate assistant narration currently sits outside the plan card, which makes the response look like unordered paragraphs and hides the relationship to the tool work. Move every assistant text segment produced during a planned run into the plan activity, interleaved with tool actions in timestamp order. Only the final assistant conclusion stays outside, as a sibling of the plan. When a run is stopped, persist every tool action that is not yet in SQLite so the plan activity and the next continuation keep the full history.

## Acceptance Criteria
- [x] Planned-run assistant narration is nested in the plan activity in message order with the tools.
- [x] Only the final assistant message stays outside the plan.
- [x] Streaming narration and tools are nested into the current plan card while the run is live.
- [x] Stopping a run persists every unpersisted tool activity to SQLite.
- [x] Interrupted tools are kept with an honest interrupted status and detail.
- [x] The persisted tool snapshot is visible in the plan activity after stop and after reload.
- [x] The model sees a concise stop summary before the next continuation.
- [x] Unit, typecheck, build, and Electron E2E pass with fresh screenshots.
