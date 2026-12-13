---
id: "031"
title: "Make always allow apply immediately"
type: "fix"
status: "done"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Fix] Make always allow apply immediately

## Description
Checking an Always Allow toggle in Settings must persist immediately without a separate Save click, and an approval-dialog Always Allow must affect the rest of the current run. Tools must read the current preferences at execution time instead of a snapshot taken at run start.

## Acceptance Criteria
- [x] Settings toggles save immediately on change.
- [x] No extra checkbox or manual approval is required after enabling.
- [x] Toggle state survives closing and reopening Settings.
- [x] Approval-dialog Always Allow applies to later actions in the same run.
- [x] The trusted prefix list keeps its own explicit save action.
- [x] E2E enables toggles, closes Settings without a Save click, and runs write plus command without dialogs.
- [x] Typecheck, unit tests, build, and Electron E2E pass.
