---
id: "045"
title: "Enforce plan first work requests"
type: "fix"
status: "in-progress"
created_at: "2026-12-14"
updated_at: "2026-12-14"
---

# [Fix] Enforce plan first work requests

## Description
Work requests sometimes run without a plan because the current prompt allows skipping small tasks. Make the work versus discussion boundary explicit, require a plan at the start of every work request with no size exception, and add a runtime guard that blocks mutating tools until the current run has a plan.

## Acceptance Criteria
- [x] The system prompt distinguishes work from discussion and requires a plan for every work request.
- [x] The update_plan tool description states the same rule with no size exception.
- [x] Write, patch, command, commit, and attachment-copy tools return a plan-required error until update_plan runs.
- [x] The plan flag resets for every new run.
- [x] The guard message tells the model to call update_plan and retry.
- [x] Unit tests cover the prompt wording and the guard.
- [x] Typecheck, unit tests, build, and Electron E2E pass.
