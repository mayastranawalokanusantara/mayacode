---
id: "022"
title: "List all known skills and gate locked premium skills"
type: "feature"
status: "in-progress"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Feature] List all known skills and gate locked premium skills

## Description
Mayacode must know every published skill, including locked premium skills, and must send the global rules plus the complete skill index on every model call. Locked skills cannot be loaded and can be suggested to the user with their price.

## Acceptance Criteria
- [x] Premium catalog metadata is cached locally even when the user is signed out.
- [x] Free, owned premium, and locked premium skills merge into one skill index.
- [x] Global rules are placed first in the stable instruction prefix and are included in compaction calls.
- [x] The complete skill index shows free, owned, and locked status with monthly price.
- [x] `list_skills` returns every known skill with access status.
- [x] `load_skill` refuses locked skills with a purchase message.
- [x] The agent is instructed to suggest a locked skill when relevant and never pretend to use it.
- [x] Internal grants still appear as owned paid access with no internal marker.
- [x] Unit tests cover locked listing, price display, read refusal, and global rule inclusion.
- [x] Typecheck, unit tests, build, and Electron E2E pass.
