---
id: "039"
title: "Sticky plan headers and tree activity"
type: "feature"
status: "in-progress"
created_at: "2026-12-14"
updated_at: "2026-12-14"
---

# [Feature] Sticky plan headers and tree activity

## Description
Keep the plan header pinned while its expanded micro action list scrolls underneath. When the plan section ends, the next plan header takes over. Render nested activity as a terminal style tree with branch guide lines, and show activity by default now that the sticky header keeps the plan in view.

## Acceptance Criteria
- [x] Activity is expanded by default on every plan card.
- [x] The plan header is sticky only while its activity is expanded and present.
- [x] Sticky headers hand over to the next plan as each card enters and leaves the view.
- [x] Nested activity uses tree branch guide lines aligned with the tool row header.
- [x] Expanded activity scrolls with the page instead of a nested scroll box.
- [x] Collapsing activity removes stickiness and returns the compact card.
- [x] Unit, typecheck, build, and Electron E2E pass with fresh screenshots.
