---
id: "047"
title: "Point local platform default to 58122"
type: "chore"
status: "in-progress"
created_at: "2026-12-14"
updated_at: "2026-12-14"
---

# [Chore] Point local platform default to 58122

## Description
The platform moved from port 8080 to 58122. Update the desktop app's default platform URL and login panel fallback, migrate a stored legacy local URL once, and keep explicit later base URLs untouched.

## Acceptance Criteria
- [ ] The app default platform URL is http://127.0.0.1:58122.
- [ ] The platform login panel fallback uses 58122.
- [ ] A stored legacy local 8080 URL migrates once to 58122.
- [ ] A base URL explicitly set after the migration is never overridden.
- [ ] Unit tests cover the default, migration, and URL normalization.
- [ ] Typecheck, unit tests, build, and Electron E2E pass.
