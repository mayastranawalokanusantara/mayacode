---
id: "052"
title: "Add zoom and pan controls to image viewer"
type: "feature"
status: "in-progress"
created_at: "2026-12-18"
updated_at: "2026-12-18"
---

# [Feature] Add zoom and pan controls to image viewer

## Description
Add zoom in, zoom out, wheel zoom, pointer drag panning while zoomed, and reset to fit in the desktop image viewer.

## Acceptance Criteria
- [x] Dedicated image viewer renders toolbar controls with zoom in, zoom out, zoom percentage readout, and reset zoom.
- [x] Mouse wheel zooms the image, and pointer drag pans it with bounded offsets only while zoomed beyond fit.
- [x] Zoom range is clamped between 50 percent and 400 percent in 25 percent steps, and reset returns to 100 percent with zero offset.
- [x] Unit tests cover geometry clamping, and Electron E2E proves toolbar zoom, wheel zoom, drag panning, bounded transform, and reset.
- [x] Typecheck, unit tests, build, Electron E2E, and visual review of initial and zoomed screenshots pass.
- [x] Documentation updated.

## Context / Notes
- Target files: new `src/renderer/src/features/viewer/image-viewer.tsx`, `image-zoom-toolbar.tsx`, `image-viewer-geometry.ts`, `src/renderer/src/features/viewer/media-viewer.tsx`, new `tests/unit/image-viewer.test.ts`, `tests/e2e/platform.spec.ts`, `README.md`.
- Interaction model: toolbar buttons, mouse wheel zoom, pointer capture drag panning while scale is above 100 percent, and reset to fit.
- Evidence screenshots: refreshed `28-image-viewer.png` and new `28-image-viewer-zoomed.png`.
