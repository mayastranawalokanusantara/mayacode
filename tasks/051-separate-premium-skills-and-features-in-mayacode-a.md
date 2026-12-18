---
id: "051"
title: "Separate premium skills and features in Mayacode app"
type: "feature"
status: "in-progress"
created_at: "2026-12-18"
updated_at: "2026-12-18"
---

# [Feature] Separate premium skills and features in Mayacode app

## Description
Separate premium skills from premium features across the desktop platform client, local catalog cache, premium catalog screen, viewer paywall copy, and agent skill indexing.

## Acceptance Criteria
- [x] Platform client parses separate `skills` and `features` catalog arrays and tags each item with `kind`.
- [x] Local SQLite catalog cache stores `kind`, migrates existing Document and Media Workspace rows to `feature`, and agent skill indexing excludes premium features.
- [x] Premium catalog screen renders separate Premium features and Premium skills sections; feature cards show activation state and never show install controls.
- [x] Viewer paywall and attachment notices describe Document and Media Workspace as a premium feature.
- [x] Unit tests and Electron E2E cover split catalog parsing, separated sections, feature activation state, and updated copy.
- [x] Typecheck, unit tests, build, Electron E2E, and visual review of updated screenshots pass.

## Context / Notes
- Target files: `src/shared/contracts/platform.contract.ts`, `src/main/platform/platform-client.ts`, `src/main/platform/platform-service.ts`, `src/main/db/migrations.ts`, `src/main/agent/agenticway-service.ts`, `src/renderer/src/stores/actions/platform.ts`, `src/renderer/src/features/skills/*`, `src/renderer/src/features/viewer/viewer-paywall.tsx`, `src/renderer/src/features/chat/composer.tsx`, tests, README.
- Local catalog rows carry `kind` with migration version 8 backfilling `document-media-workspace` as `feature`.
- Evidence screenshots refreshed: `19-platform-skills-signed-out.png`, `20-platform-skills-signed-in.png`, `21-platform-skills-installed.png`, `22-platform-skills-revoked.png`, `30-viewer-paywall.png`.
