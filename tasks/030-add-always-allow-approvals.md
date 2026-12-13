---
id: "030"
title: "Add always allow approvals"
type: "feature"
status: "done"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Feature] Add always allow approvals

## Description
Add explicit always-allow preferences for file changes and terminal commands so the user can stop confirming every action. The approval dialog offers a checkbox, Settings > Safety can change or reset it, and path guards remain active.

## Acceptance Criteria
- [x] Preferences persist always-allow file changes and always-allow commands.
- [x] Approval dialog offers the relevant always-allow checkbox.
- [x] Approving with the checkbox persists the preference.
- [x] Writes, patches, and attachment copies skip approval when file changes are always allowed.
- [x] Commands skip approval when commands are always allowed.
- [x] Settings > Safety shows both toggles, warnings, and a reset action.
- [x] Path guards and command execution boundaries remain unchanged.
- [x] Unit, typecheck, build, and Electron E2E pass.
