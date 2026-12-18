---
id: "049"
title: "Point default platform URL to hosted domain"
type: "feature"
status: "in-progress"
created_at: "2026-12-18"
updated_at: "2026-12-18"
---

# [Feature] Point default platform URL to hosted domain

## Description
Switch Mayacode's default Mayacode Platform origin from the local port to the hosted domain `https://mayacodeplatform.mayastranawaloka.com`, migrate stored legacy local defaults once, update the renderer fallback and docs, and keep `MAYACODE_PLATFORM_URL` as the override for local development.

## Acceptance Criteria
- [x] Shared default constant points to `https://mayacodeplatform.mayastranawaloka.com`.
- [x] Platform store uses the hosted default and migrates stored `8080` and `58122` localhost defaults once without overriding later custom choices.
- [x] Renderer platform URL input falls back to and hints the hosted domain.
- [x] README documents the hosted default and local override.
- [x] Unit tests, typecheck, build, and installed app packaging pass.

## Context / Notes
- Target files: `src/shared/contracts/platform.contract.ts`, `src/main/platform/platform-store.ts`, `src/renderer/src/features/skills/platform-login-panel.tsx`, `tests/unit/platform.test.ts`, `README.md`.
- `MAYACODE_PLATFORM_URL` continues to override the default at runtime.
