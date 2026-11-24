---
id: "012"
title: "Remove Turn Cap and Add Token Accounting With Context Compaction"
type: "feature"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Feature] Remove Turn Cap and Add Token Accounting With Context Compaction

## Description
Remove the artificial assistant turn limit, expose token usage per model turn and against the model context window, and add structured automatic and manual context compaction.

## Acceptance Criteria
- [x] Agent runs pass `maxTurns: null` and are never stopped by a built in turn cap
- [x] Every model turn emits input and output token counts
- [x] Usage is persisted on the assistant or tool row produced by that turn
- [x] Composer shows a context bar with used tokens, model window, percent, and a Compact action
- [x] Bar turns red at 80 percent and shows a compacting state during summarization
- [x] Automatic compaction runs before a send when usage reaches 80 percent of the window
- [x] Manual compaction is available between runs
- [x] Summary preserves objective, constraints, decisions, files, commands, tool outcomes, errors, open tasks, next steps, and key facts
- [x] Replay resumes from the latest compaction marker
- [x] Compaction renders as a collapsible handoff card
- [x] Migration 3 adds context counters and the compaction marker flag
- [x] Unit coverage for usage attachment and post-compaction replay
- [x] Playwright covers token bar, automatic compaction, manual compaction, and restore
- [x] Debian package rebuilt and installed

## Context / Notes
- Context window comes from the provider model catalog and is stored on the session
- Unknown windows disable automatic compaction but keep manual compaction available
- The summary prompt is original to Mayacode and does not reference third party CLI internals
