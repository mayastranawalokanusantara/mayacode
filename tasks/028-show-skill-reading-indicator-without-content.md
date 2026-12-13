---
id: "028"
title: "Show skill reading indicator without content"
type: "feature"
status: "done"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Feature] Show skill reading indicator without content

## Description
When the agent loads a skill, the chat surface must show `reading skill <name>` and keep the skill body out of the visible tool output. The model still receives the full skill instructions in the tool result payload.

## Acceptance Criteria
- [x] Streaming and persisted `load_skill` rows render `reading skill <name>`.
- [x] Successful skill bodies are not expandable or visible in chat.
- [x] Display text stored in SQLite is the short reading indicator, while the model payload keeps the full result.
- [x] Failed skill loads still show their error.
- [x] Instructions tell the agent not to paste skill bodies into replies.
- [x] Unit and Electron E2E coverage pass.
