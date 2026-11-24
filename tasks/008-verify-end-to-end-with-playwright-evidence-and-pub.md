---
id: "008"
title: "Verify End to End With Playwright Evidence and Publish Branches"
type: "test"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Test] Verify End to End With Playwright Evidence and Publish Branches

## Description
Prove the full flow against a deterministic local provider, capture visual evidence, review every screenshot, document the release, and publish both branches.

## Acceptance Criteria
- [x] Local mock provider serves models and streaming chat completions
- [x] Playwright Electron test covers welcome, project open, provider add, model select, chat, viewer, approval denial, and restart restore
- [x] Approval denial leaves the project untouched
- [x] Session history survives an application restart
- [x] Ten screenshots captured in light and dark themes
- [x] Every screenshot reviewed for layout, contrast, and state correctness
- [x] Visual catalogue and zip archive generated
- [x] README, changelog, and PRDs updated
- [x] Unit tests and typecheck green
- [x] Published to `origin/devv` and `origin/main`

## Context / Notes
- Mock provider lives in `tests/e2e/mock-provider.ts` and requires no real credentials
- Evidence lives in `docs/preview/screenshots` with the catalogue at `docs/preview/allpages.md`
