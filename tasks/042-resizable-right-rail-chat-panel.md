---
id: "042"
title: "Resizable right rail chat panel"
type: "feature"
status: "in-progress"
created_at: "2026-12-14"
updated_at: "2026-12-14"
---

# [Feature] Resizable right rail chat panel

## Description
Let the user resize the right rail chat when a file is open in the center. The rail minimum stays at the current 440 px and the maximum is half the app window. Add a draggable divider with a grip, keyboard resizing, window resize clamping, and a persisted width.

## Acceptance Criteria
- [x] A divider between the viewer and chat resizes the rail with the pointer.
- [x] The rail minimum is 440 px and the maximum is half the app window.
- [x] The divider supports arrow keys, Home, End, and a visible focus state.
- [x] Double click resets the rail to the minimum width.
- [x] The chosen width persists across app reloads and clamps when the window shrinks.
- [x] The chat and viewer both reflow without horizontal overflow.
- [x] Electron E2E verifies the default, dragged, maximum, and minimum widths.
- [x] Typecheck, unit tests, build, and Electron E2E pass with fresh screenshots.
