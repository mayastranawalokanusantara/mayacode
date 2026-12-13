---
id: "025"
title: "Invert app icon to black triangle on white"
type: "fix"
status: "done"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Fix] Invert app icon to black triangle on white

## Description
Use the platform triangle inverted for the Mayacode application icon. The icon background is white, the outer triangle is black, and the inner cutout is white. Update the packaged PNG, ICO, SVG, and the in-app title bar mark to match.

## Acceptance Criteria
- [x] SVG source uses a white rounded background, black downward triangle, and white inner cutout.
- [x] Linux icon set regenerated at 16, 24, 32, 48, 64, 128, 256, 512, and 1024 pixels.
- [x] Windows ICO regenerated with multiple sizes.
- [x] In-app logo matches the white tile and black inverted triangle.
- [x] Typecheck, tests, build, and Debian packaging pass.
