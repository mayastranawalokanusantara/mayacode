---
id: "036"
title: "Move plan block into the response timeline"
type: "feature"
status: "in-progress"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Feature] Move plan block into the response timeline

## Description
Replace the sticky plan header with an inline plan card that lives at the start of the AI response. Persist one display-only plan message per run, update it in place as steps change, and keep older plans in history. The card scrolls with the conversation and never covers the message list.

## Acceptance Criteria
- [x] The sticky plan block above the chat is removed.
- [x] A plan card renders inside the message timeline after the user message that started the run.
- [x] Plan updates rewrite the same card instead of spawning duplicates.
- [x] Each run keeps its own historical plan card.
- [x] Plan messages are excluded from model input.
- [x] Plan cards show completed checks, active or paused state, pending circles, and progress.
- [x] Unit, typecheck, build, and Electron E2E pass with fresh screenshots.
