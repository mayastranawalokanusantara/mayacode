---
id: "013"
title: "Harden Stream Interruptions and Read Nested Context Limits"
type: "fix"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Fix] Harden Stream Interruptions and Read Nested Context Limits

## Description
Stop long provider responses from being cut by a short client timeout, surface a clear recovery path, preserve partial output after a drop or stop, and read context windows from nested provider metadata.

## Acceptance Criteria
- [x] Provider client timeout raised from 2 minutes to 10 minutes
- [x] Two automatic retries for transient connection failures
- [x] Partial assistant text persisted and marked interrupted on failure or stop
- [x] Interface shows an `Interrupted` label and a recovery message
- [x] Model parser reads `limit.context` and `top_provider.context_length`
- [x] Stale model caches refresh when context metadata is missing
- [x] Session context window syncs after models refresh
- [x] Clear connection error message replaces raw transport strings
- [x] Unit coverage for nested context limits
- [x] Playwright covers a mid stream drop with partial output and recovery
- [x] Package rebuilt and installed

## Context / Notes
- The short timeout was the likely cause of mid-run cuts on long responses
- The context bar previously omitted capacity because the provider nests it under `limit.context`
