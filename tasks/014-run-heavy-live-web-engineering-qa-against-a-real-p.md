---
id: "014"
title: "Run Heavy Live Web Engineering QA Against a Real Provider"
type: "test"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Test] Run Heavy Live Web Engineering QA Against a Real Provider

## Description
Exercise Mayacode with real provider calls on a full web application build, a focused repair pass, and a read-only review, then verify the generated app with an independent browser suite.

## Acceptance Criteria
- [x] Real provider key supplied only through environment variables
- [x] Heavy prompt builds a zero-dependency Kanban app from an empty project
- [x] Tool calls and write approvals complete without leaks or errors
- [x] Follow-up turn fixes form behavior and writes README plus manual QA checklist
- [x] Read-only turn summarizes architecture without editing files
- [x] External Playwright verifies create, search, move, drag, edit, delete, export, import, invalid import, persistence, theme, mobile width, and form close
- [x] No page errors in the generated app
- [x] Per-card token counters replace the stacked turn list and are verified live
- [x] Context bar shows the real 1.0M window from provider metadata
- [x] QA report, reusable driver, prompts, screenshots, and generated app archive committed
- [x] No credential appears in the repository, prompts, or screenshots

## Context / Notes
- Model: `deepseek-v4.1-flash`
- The first open-ended build produced a complete app across 20 model turns and was stopped by the harness guard, not by a product turn limit
- Generated app totals about 1,700 lines across HTML, CSS, and JavaScript
- QA evidence lives in `docs/qa/live-web`
