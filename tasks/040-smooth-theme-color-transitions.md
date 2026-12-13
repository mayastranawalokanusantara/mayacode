---
id: "040"
title: "Smooth theme color transitions"
type: "fix"
status: "in-progress"
created_at: "2026-12-14"
updated_at: "2026-12-14"
---

# [Fix] Smooth theme color transitions

## Description
Theme changes currently apply instantly and unevenly. Some surfaces and borders use their own short transitions, while others jump, which makes the background and hairlines flicker with mismatched contrast. Apply one coordinated color transition for backgrounds, borders, text, icons, shadows, and outlines whenever the resolved theme changes, and keep the transition out of startup and reduced-motion.

## Acceptance Criteria
- [x] Theme changes animate backgrounds, borders, text, icons, and shadows together.
- [x] All color transitions use the same duration and easing during a theme switch.
- [x] Startup applies the saved theme without an animation flash.
- [x] Reduced motion disables the theme animation.
- [x] Rapid theme toggles restart the transition cleanly.
- [x] Electron E2E verifies the transition class, duration, final theme, and stable screenshots.
- [x] Typecheck, unit tests, build, and Electron E2E pass.
