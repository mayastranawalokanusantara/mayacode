---
id: "010"
title: "Add Clipboard Image Paste to the Chat Composer"
type: "feature"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Feature] Add Clipboard Image Paste to the Chat Composer

## Description
Allow pasting images from the clipboard into the prompt box, preview and remove attachments, send them as multimodal input, and restore them with the session.

## Acceptance Criteria
- [x] Paste handler accepts PNG, JPEG, WebP, and GIF images
- [x] Up to 4 images per message, each at most 5 MB
- [x] Attachment thumbnails render above the textarea with a remove control
- [x] Images send as `input_image` content parts with a data URL
- [x] IPC validation enforces mime type, count, and total size
- [x] User bubbles render sent images above the text
- [x] Images persist in SQLite and replay into the model history
- [x] Playwright covers paste, send, render, and restore without real credentials
- [x] PRDs, README, catalogue, and preview archive updated
- [x] Debian package rebuilt and installed

## Context / Notes
- Display metadata is stored under `displayImages` and stripped before model replay
- The text field can be empty when at least one image is attached
