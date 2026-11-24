---
id: "006"
title: "Build Monochrome Workspace Interface With Explorer Viewer and Split Chat"
type: "feature"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Feature] Build Monochrome Workspace Interface With Explorer Viewer and Split Chat

## Description
Deliver the full renderer experience: welcome and recent projects, explorer, sessions, chat with streaming, Monaco read only viewer, provider settings, theme switching, approvals, and toasts.

## Acceptance Criteria
- [x] Welcome surface with open project, recent projects, and key warning
- [x] Lazy explorer tree with directory expansion and skip rules
- [x] Session list with create, rename, delete, and restore
- [x] Chat surface centered by default and moved to a 380 px rail when a file opens
- [x] Monaco read only viewer with monochrome themes and language detection
- [x] Streaming text, tool rows, reasoning disclosure, and Markdown rendering
- [x] Model picker grouped by provider with search and manual model entry
- [x] Settings modal with providers CRUD, appearance, rules, and about
- [x] Approval dialog for agent file writes
- [x] Draft text preserved across layout switches
- [x] Verified live chat, split viewer, settings, and write denial on the real provider

## Context / Notes
- Zustand store split into action slices to keep files small
- File tree loads on demand and caches children per directory key
- Shared ChatPanel instance preserves scroll and draft between center and rail
