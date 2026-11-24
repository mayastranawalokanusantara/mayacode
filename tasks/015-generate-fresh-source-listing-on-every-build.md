---
id: "015"
title: "Generate Fresh Source Listing on Every Build"
type: "chore"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Chore] Generate Fresh Source Listing on Every Build

## Description
Consolidate all shell scripts into `scripts/sh`, add a generator that writes the primary source, build configuration, tests, and product docs into `docs/listing/listing.txt`, and run it automatically after every successful build.

## Acceptance Criteria
- [x] All shell scripts live under `scripts/sh`
- [x] Root entrypoints updated to `scripts/sh/build.sh` and `scripts/sh/install.sh`
- [x] `generate-listing.sh` selects primary source, build scripts, configuration, tests, README, AGENTS, and PRDs
- [x] Output contains repository metadata, table of contents, file paths, and file contents
- [x] Generator excludes binaries, lockfiles, generated screenshots, QA evidence, and itself
- [x] Listing is regenerated automatically at the end of `build.sh`
- [x] Build verified and refreshed listing produced with the current commit
- [x] New installer path verified with package installation and rules bootstrap
- [x] Generated listing committed at `docs/listing/listing.txt`

## Context / Notes
- Listing size: 129 files, about 428 KB
- Output header records branch, commit, version, timestamp, file count, and total bytes
- Regenerate manually with `bash scripts/sh/generate-listing.sh`
