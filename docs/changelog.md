# Changelog

All notable changes to Mayacode are documented here. The format follows Keep a Changelog and the project uses semantic versioning.

## 0.3.0 - 2026-12-13

### Added

- Local premium catalog cache for every published skill, including locked skills.
- Complete skill index with free, owned premium, and locked premium status plus monthly price.
- `list_skills` agent tool.
- Purchase guidance when a task matches a locked premium skill.
- Global rules included in compaction model calls, not only the main agent run.

### Changed

- `load_skill` refuses locked premium skills.
- Instructions place global rules first in the cache-friendly prefix.
- Premium catalog refresh runs at app launch and on Skills sync.

## 0.2.0 - 2026-12-12

### Added

- Google sign in through Mayacode Platform with a system browser loopback callback and PKCE.
- Premium skills page with prices, trials, access state, install, update, uninstall, and sync.
- Platform app token storage through the OS key store with an AES-256-GCM fallback.
- Hash pinned premium skill downloads with ZIP validation and safe extraction.
- Merged free Mayaagenticway and installed premium skills in the agent skill index.
- Entitlement sync at launch, on window focus, and every six hours.
- Automatic removal of expired, revoked, or signed out premium skills.

### Changed

- Agenticway status now reports free and premium skill counts separately.

## 0.1.0 - 2026-11-24

### Added

- Electron 45 desktop shell with a frameless monochrome window.
- React 19 workspace with welcome surface, recent projects, and provider warning.
- Lazy project explorer with generated folder skipping and read only file access.
- Chat surface that centers when idle and moves to a right rail when a file is open.
- Monaco read only source viewer with language detection and monochrome themes.
- Streaming agent runtime built on the OpenAI Agents SDK with text, reasoning, tool, usage, abort, and failure events.
- SQLite persistence for projects, sessions, messages, providers, model cache, usage, and preferences.
- BYOK provider registry for OpenCode Go, DeepSeek, OpenAI, and custom endpoints.
- Runtime model discovery from the provider model list.
- Encrypted key storage through the OS key store with an AES-256-GCM fallback.
- Project tool suite: list directory, read file, search text, write file with approval, and load skill.
- External Mayaagenticway rules and skill loading with no vendoring.
- Provider, appearance, rules, and about settings panels.
- Debian packaging, build pipeline, terminal installer, uninstaller, and Windows installer scaffold.
- Per turn token counters attached to each tool or assistant card, plus a context usage bar against the model context window.
- Automatic and manual context compaction with a structured handoff summary card.
- Runs without an artificial turn limit, leaving provider limits in control.
- Guarded terminal tool with per command approval, live streaming output, environment scrubbing, timeout, and process tree termination.
- Surgical `apply_patch` edits with ambiguity checks and diffs.
- Git status, diff, log, and commit tools through the system binary, with commit approval and no push.
- Lightweight cross language symbol search without a language server.
- Hidden Electron page preview with screenshot, DOM text, and console warnings, restricted to project files and loopback URLs.
- Safety settings for trusted read-only command prefixes.
- Windows platform scaffolding: PowerShell shell adapter, Windows paths, ICO icon, NSIS config, and Windows build script.
- Expanded line diffs for every write, with translucent green additions and translucent red removals in chat and approval dialogs.
- Partial assistant output preserved and marked interrupted when a stream drops or is stopped.
- Provider model metadata reads context limits from nested `limit.context` fields.
- Provider client timeout raised to ten minutes with two transient retries.
- Vitest unit coverage and Playwright Electron end to end coverage with visual evidence.

### Security

- Renderer sandbox, context isolation, and disabled Node integration.
- Path guard against traversal, symlink escape, and `.git` access.
- Secret scanning in the build pipeline and redacted logging.
