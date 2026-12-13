---
id: "024"
title: "Add spreadsheet sheet tabs"
type: "feature"
status: "done"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Feature] Add spreadsheet sheet tabs

## Description
An XLSX can contain several sheets. The viewer must expose every parsed sheet instead of showing only the first one.

## Acceptance Criteria
- [x] CSV and TSV render as a single named sheet.
- [x] XLSX renders every sheet with a tab for each sheet.
- [x] The active sheet controls the row and column count, header, and body.
- [x] The E2E fixture verifies a second sheet tab.
