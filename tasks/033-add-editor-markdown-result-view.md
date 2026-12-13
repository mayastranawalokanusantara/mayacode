---
id: "033"
title: "Add editor Markdown result view"
type: "feature"
status: "done"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Feature] Add editor Markdown result view

## Description
When a Markdown file is open in the center viewer, show a View result button that renders the document with the chat Markdown renderer. Toggle back to source with View source.

## Acceptance Criteria
- [x] Markdown files expose a View result button in the viewer header.
- [x] Preview renders headings, paragraphs, tables, lists, and code blocks cleanly.
- [x] View source returns to Monaco.
- [x] Preview uses the same Markdown component and code copy behavior as chat.
- [x] Images that fail to load show a readable fallback.
- [x] Unit, typecheck, build, and Electron E2E pass.
