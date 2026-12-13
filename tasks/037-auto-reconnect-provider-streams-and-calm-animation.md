---
id: "037"
title: "Auto reconnect provider streams and calm animations"
type: "feature"
status: "in-progress"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Feature] Auto reconnect provider streams and calm animations

## Description
Keep runs alive through transient provider connection drops. Retry retryable network, timeout, rate limit, and server errors with backoff for up to 60 minutes while preserving partial output, exposing a calm reconnect notice, and allowing the user to stop. Slow the app spin and pulse animations to a natural pace.

## Acceptance Criteria
- [x] Retryable connection, timeout, 429, and 5xx failures reconnect with exponential backoff.
- [x] The reconnect window is capped at 60 minutes from the first drop, reset after real progress.
- [x] Auth, validation, and other non-retryable failures still fail immediately.
- [x] The UI shows a reconnect notice with attempt, countdown, and the 60 minute window.
- [x] Partial output stays visible during the wait and is replaced when the retry produces text.
- [x] Stopping during the wait keeps the latest partial output and timestamped interruption marker.
- [x] Exhausted reconnect windows persist partial output and report a clear error.
- [x] Spinner and caret animations run at a calmer pace.
- [x] Unit, typecheck, build, and Electron E2E pass with fresh screenshots.
