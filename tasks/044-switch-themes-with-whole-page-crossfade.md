---
id: "044"
title: "Switch themes with a whole page crossfade"
type: "fix"
status: "in-progress"
created_at: "2026-12-14"
updated_at: "2026-12-14"
---

# [Fix] Switch themes with a whole page crossfade

## Description
The per-element color transition makes text and hairlines fade at different perceived rates, which looks patchy. Replace it with one atomic whole-page transition: capture the old theme, apply the new theme and React state together, then crossfade the complete page with the View Transition API. Await the transition before persisting the preference, and skip it for startup and reduced motion.

## Acceptance Criteria
- [x] Theme changes use one whole-page crossfade instead of per-element color transitions.
- [x] The theme attribute and React theme state update atomically inside the transition callback.
- [x] The preference save is awaited after the transition.
- [x] Startup applies the saved theme without a crossfade.
- [x] Reduced motion skips the crossfade.
- [x] A visible transition marker exists for E2E and clears when finished.
- [x] Typecheck, unit tests, build, and Electron E2E pass with stable screenshots.
