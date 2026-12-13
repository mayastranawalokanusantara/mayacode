---
id: "038"
title: "Collapse micro process activity under plan cards"
type: "feature"
status: "in-progress"
created_at: "2026-12-13"
updated_at: "2026-12-14"
---

# [Feature] Collapse micro process activity under plan cards

## Description
Keep plan-first responses compact. When a run has a plan, hide its tool and micro process rows by default behind an Activity control on the plan card. Expanding shows the original tool rows in chronological order. Runs without a plan keep their tool rows visible.

## Acceptance Criteria
- [x] Plan cards show an Activity control with the number of tool actions.
- [x] Tool activity for a plan run is hidden by default.
- [x] Expanding the Activity control restores the original chronological tool rows.
- [x] Streaming tool activity is hidden and revealed by the same control.
- [x] Runs without a plan keep tool rows visible.
- [x] Activity state is per plan card and resets to collapsed on reload.
- [x] Unit, typecheck, build, and Electron E2E pass with fresh screenshots.
