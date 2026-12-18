---
id: "050"
title: "Fix profile avatar and automatic platform sync"
type: "fix"
status: "in-progress"
created_at: "2026-12-18"
updated_at: "2026-12-18"
---

# [Fix] Fix profile avatar and automatic platform sync

## Description
Fix the broken platform profile image in the Skills header by allowing HTTPS avatar images in the renderer CSP and adding an initials fallback when an image fails. Make premium catalog and entitlement sync automatic on launch, on window focus, on visibility or online events, every six hours, and whenever the Skills screen opens, without requiring the Sync button.

## Acceptance Criteria
- [ ] Renderer CSP permits HTTPS avatar images and the account chip falls back to initials if the photo URL fails to load.
- [ ] `usePlatformAutoSync` runs platform sync on app launch, focus, visibility, online, and a six-hour interval; `SkillsScreen` also syncs on open.
- [ ] Platform sync deduplicates concurrent runs, updates loading on initial load, and refreshes catalog and status without manual button clicks.
- [ ] Electron E2E proves revoked access updates the Skills screen after a focus event without clicking Sync and the account chip is visible.
- [ ] Typecheck, unit tests, build, Electron E2E, and visual review of updated screenshots pass; changes are pushed to `devv` and `main`.

## Context / Notes
- Target files: `src/renderer/index.html`, `src/renderer/src/features/skills/skills-screen.tsx`, new `platform-account-chip.tsx`, `src/renderer/src/stores/actions/platform.ts`, new `src/renderer/src/app/use-platform-auto-sync.ts`, `src/renderer/src/app/App.tsx`, `tests/e2e/platform.spec.ts`, `README.md`.
- Broken avatar root cause: CSP `img-src` only allowed `'self' data: blob:`, so Google profile photo URLs from `https://*.googleusercontent.com` were blocked.
- Stale skills root cause: window focus listener was the only sync trigger and did not run at startup, on screen open, or on the documented six-hour interval.
