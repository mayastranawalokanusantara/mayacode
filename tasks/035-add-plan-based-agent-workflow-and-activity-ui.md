---
id: "035"
title: "Add plan based agent workflow and activity UI"
type: "feature"
status: "in-progress"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Feature] Add plan based agent workflow and activity UI

## Description
Teach the agent to maintain a visible plan with update_plan, persist it per session, render it as a checklist with pending circles and completed checks, order assistant text and tool activity chronologically, and keep interrupted work visible with a timestamped marker.

## Acceptance Criteria
- [x] System prompt requires a plan for multi-step work.
- [x] update_plan tool validates and persists steps.
- [x] Plan survives session reload through the sessions plan API.
- [x] Plan block shows pending circles, active spinner, completed checks, and progress.
- [x] update_plan never appears as a raw tool row.
- [x] Consecutive tool rows render in one grouped activity card with human labels.
- [x] Assistant text and tool activity render chronologically in streaming and restored history.
- [x] Stopping a run keeps partial text and tool activity, then adds an interruption marker with the stop time.
- [x] Explicit stop E2E verifies the retained response after reload.
- [x] Unit, typecheck, build, and Electron E2E pass.
