---
id: "003"
title: "Implement SQLite Persistence and Project Sessions"
type: "feature"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Feature] Implement SQLite Persistence and Project Sessions

## Description
Implement the local SQLite layer with idempotent migrations, project and session repositories, message sequencing, preferences, and typed IPC handlers for the workflow.

## Acceptance Criteria
- [x] Database opens with WAL, foreign keys, and mode 0600 at the XDG data path
- [x] Schema migration applies once and is idempotent
- [x] Project upsert, activation, and cascade delete implemented
- [x] Session create, list, rename, and delete implemented
- [x] Messages persist in sequence with payload replay support
- [x] Preferences store theme and last project/session selections
- [x] IPC handlers validate input with Zod and return typed results
- [x] Unit tests cover migrations, repositories, cascade behavior, and preferences

## Context / Notes
- Electron 45 Node 24 `node:sqlite` DatabaseSync keeps the app free of native addons
- Verified database file permissions and preference IPC on a running window
