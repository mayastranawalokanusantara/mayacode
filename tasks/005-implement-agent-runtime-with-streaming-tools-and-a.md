---
id: "005"
title: "Implement Agent Runtime With Streaming Tools and AgenticWay Rules"
type: "feature"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Feature] Implement Agent Runtime With Streaming Tools and AgenticWay Rules

## Description
Deliver the main process agent runtime with OpenAI Agents SDK streaming, SQLite backed history, project tools, write approvals, and external Mayaagenticway rules loading.

## Acceptance Criteria
- [x] Runtime uses `@openai/agents` with Chat Completions and a custom OpenAI client
- [x] OpenCode Go requests send `User-Agent` and `x-opencode-session`
- [x] Streaming maps text deltas, tool calls, tool results, usage, abort, and failures
- [x] SQLite session implements the Agents SDK `Session` contract
- [x] Tools cover list, read, search, write with approval, and skill loading
- [x] Path guard blocks traversal, symlink escape, and `.git` access
- [x] Mayaagenticway rules and skill index load from an external directory
- [x] Verified against the live OpenCode Go API with a real tool call and persisted history
- [x] Unit tests cover session mapping, agenticway parsing, instructions, and file guards

## Context / Notes
- User messages are persisted before the run and the SDK runs with an empty input array so history is not duplicated
- Write approvals time out after 120 seconds and default to denial
