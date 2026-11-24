---
id: "016"
title: "Show AI File Diffs Expanded in Chat and Approvals"
type: "feature"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Feature] Show AI File Diffs Expanded in Chat and Approvals

## Description
Render unified diffs for every AI file write, expanded by default, with translucent green additions and translucent red removals. Keep other tool output collapsed by default.

## Acceptance Criteria
- [x] Unified diff service handles creates, edits, deletes, appends, and unchanged files
- [x] Writes compare against the current file before approval
- [x] Approval dialog shows the expanded diff with added, removed, hunk, and file lines
- [x] Completed write tool rows show the expanded diff in chat
- [x] Added lines use a translucent green background and green text
- [x] Removed lines use a translucent red background and red text
- [x] Other tool output stays collapsed until the user expands it
- [x] Diffs persist in message history and render after restart
- [x] Unit tests cover create, edit, append, delete, and unchanged diffs
- [x] Playwright covers edit approval, approval, post-write diff, denial, and restore
- [x] Source listing regenerated during build
- [x] Debian package rebuilt and installed

## Context / Notes
- Diff output is wrapped in a marker inside the tool result so the UI can separate the summary from the diff
- Approval requests carry the diff across IPC without exposing file system access to the renderer
