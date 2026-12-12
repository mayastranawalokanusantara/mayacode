---
id: "020"
title: "Enforce premium skill install and expiry lifecycle"
type: "feature"
status: "done"
created_at: "2026-12-12"
updated_at: "2026-12-12"
---

# [Feature] Enforce premium skill install and expiry lifecycle

## Description
Install premium skills sold on the platform into a managed local directory, merge them into the agent skill index, and remove them automatically when entitlement expires or the account is signed out.

## Acceptance Criteria
- [x] Premium skill store lives under the Mayacode data directory, not inside the free Mayaagenticway bundle.
- [x] Download verifies TLS, byte size, SHA-256, ZIP structure, single top-level skill folder, and safe relative paths before extraction.
- [x] Installed skill metadata records skill id, version, hash, installed time, and entitlement expiry in local SQLite.
- [x] Agent loader merges free and active premium skills, keeps names unique, and `load_skill` can read both without path traversal.
- [x] Entitlement sync runs on app focus, on a six hour timer, and on launch; offline use is limited to the locally stored expiry.
- [x] Expired, revoked, or signed out skills are removed from disk and disappear from the agent index at the next sync.
- [x] Uninstall action removes a premium skill and its metadata without touching the free bundle.
- [x] UI shows installed version, expiry countdown, uninstall, and reinstall states.
- [x] Tests cover archive validation, traversal rejection, hash mismatch, expiry removal, and merged loader output.
- [x] Changelog and README document the premium lifecycle and platform requirement.

## Context / Notes
- Platform download contract is defined in `mayacode-platform` task 003.
- Removal is deterministic and idempotent; partial extraction is cleaned up on failure.
- Target files: `src/main/platform/premium`, `src/main/agent/agenticway-loader.ts`, `src/main/agent/agent-tools.ts`, `src/renderer/src/features/skills`.
