---
id: "041"
title: "Polish nested plan activity layout"
type: "fix"
status: "in-progress"
created_at: "2026-12-14"
updated_at: "2026-12-14"
---

# [Fix] Polish nested plan activity layout

## Description
The nested action tree is too cramped. Diffs and previews touch the panel edges, tool rows have no breathing room, and branch lines do not align with the row content. Frame the activity list, give each row a consistent height and hover area, align the tree branches, and inset diffs, output, and previews into bordered blocks.

## Acceptance Criteria
- [x] Activity sits in an inset panel with a border, radius, and consistent padding.
- [x] Tool rows use a 32 pixel header with hover background and aligned targets.
- [x] Tree branch lines align with the row header center.
- [x] Diffs, output blocks, and previews are inset with their own border and radius.
- [x] Long targets, usage, status, and disclosure controls stay aligned.
- [x] Electron E2E verifies the activity panel and tree rows.
- [x] Typecheck, unit tests, build, and Electron E2E pass with fresh screenshots.
