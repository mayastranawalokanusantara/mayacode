---
id: "032"
title: "Improve Markdown code block rendering"
type: "fix"
status: "done"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Fix] Improve Markdown code block rendering

## Description
Fenced code blocks without a language were rendered as inline code, collapsing directory trees and other plain-text blocks into one line. Render every fenced block as a block, preserve newlines, add a copy action, and improve chat Markdown spacing.

## Acceptance Criteria
- [x] Fenced code blocks without a language render as blocks.
- [x] Tree characters and line breaks are preserved.
- [x] Copy reads the rendered block text.
- [x] Inline code stays compact and distinct from blocks.
- [x] Headings, lists, tables, and quotes have better vertical rhythm.
- [x] Unit, typecheck, build, and Electron E2E pass.
