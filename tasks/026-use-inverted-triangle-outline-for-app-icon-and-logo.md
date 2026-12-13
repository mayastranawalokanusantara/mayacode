---
id: "026"
title: "Use inverted triangle outline for app icon and logo"
type: "fix"
status: "done"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Fix] Use inverted triangle outline for app icon and logo

## Description
Replace the filled triangle with cutout with a clean downward triangle outline. The app icon keeps a white rounded tile and uses a black stroke. The in-app mark matches. The packaged PNG, ICO, and SVG sources are regenerated.

## Acceptance Criteria
- [x] App icon is a white rounded tile with a black downward triangle outline.
- [x] No filled top band remains.
- [x] In-app logo uses the same outline geometry.
- [x] Linux PNG sizes and Windows ICO are regenerated.
- [x] Typecheck, tests, build, Debian packaging, and screenshots pass.
