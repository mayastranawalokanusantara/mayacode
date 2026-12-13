---
id: "023"
title: "Add staged attachments and premium document media viewers"
type: "feature"
status: "done"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Feature] Add staged attachments and premium document media viewers

## Description
Mayacode must accept any user attachment, stage it in a temp area, copy it into the project on demand, and render PDF, DOCX, PPTX, spreadsheet, image, video, and audio files in the main editor pane. Code and text stay free. Every non-code viewer and document attachment action requires the document and media workspace entitlement. Image paste for coding context stays free.

## Acceptance Criteria
- [x] Composer accepts file picker, drag and drop, and clipboard files up to the size limit.
- [x] Attachments are staged under the app temp directory with sanitized names and IDs.
- [x] Chat messages persist attachment metadata and render chips or image previews.
- [x] Agent context lists staged attachments and exposes `list_attachments` plus `save_attachment`.
- [x] `save_attachment` copies into the project through the path guard and requires approval.
- [x] PDF, DOCX, PPTX, XLSX, CSV, image, video, and audio files open in the center viewer.
- [x] Non-code viewers and non-image attachment actions are gated by the document and media workspace entitlement. Image paste for coding context stays free.
- [x] Locked viewers show a clear paywall with price and a path to the Skills page.
- [x] Text and code viewing stays free.
- [x] Unit tests, typecheck, build, Electron E2E, screenshots, and docs pass.

## Context / Notes
- Entitlement slug: `document-media-workspace`.
- Viewer rendering stays local; no user document is uploaded to a third party.
