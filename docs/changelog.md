# Changelog

All notable changes to Mayacode are documented here. The format follows Keep a Changelog and the project uses semantic versioning.

## 0.4.0 - 2026-12-13

### Added

- File picker, drag and drop, and clipboard attachments with a 25 MB per-file and 100 MB per-message limit.
- Private temp staging with sanitized names, 0600 permissions, and seven day cleanup.
- `list_attachments` and `save_attachment` agent tools with explicit copy approval and project path guarding.
- Persisted attachment metadata and chips in chat messages.
- PDF viewer with page navigation and zoom.
- DOCX viewer with local document rendering.
- PPTX viewer with local slide parsing, text, shapes, and embedded images.
- XLSX and CSV viewer with a sheet table.
- Image, video, and audio viewers with local blob playback.
- Document and Media Workspace entitlement gate with a paywall and monthly price.
- Wallet kitten mascot across skills pricing, checkout, landing, and viewer paywall.
- End to end fixtures and coverage for attachment staging, PDF, DOCX, PPTX, spreadsheet, image, audio, and locked viewer states.

### Changed

- The app icon and in-app mark now use the platform triangle inverted: black downward triangle outline on a white tile.
- Installer and build output now use a compact step list, live progress bars, one timestamped log file, and a concise final summary.
- Skill loading now shows `reading skill <name>` and hides the skill body from the chat; the model still receives the full instructions.
- Approval dialogs now offer Always Allow for file changes and terminal commands. Settings > Safety saves each toggle immediately, includes a master switch for every action, and applies changes to the current run through live preference reads.
- Markdown fenced code blocks without a language now render as true blocks, preserve directory trees and line breaks, and expose a copy action. Chat spacing for headings, lists, tables, and quotes is improved.
- Markdown files in the editor now have a View result button that renders headings, tables, lists, code blocks, and links, with View source to return to Monaco.
- Token streaming is batched to animation frames, Markdown and tool rows are memoized, chat autoscroll is frame-scheduled, and scrollbar gutters stay stable in chat and preview.
- The agent now plans multi-step work through `update_plan`, and each response gets an inline plan card with completed checks, an active step, pending circles, and a progress bar. Plan updates rewrite the same card instead of adding duplicates. Tool actions are nested under the plan as a framed tree, expanded by default. Tree rows use consistent height and hover areas, branch guide lines align to each row, and diffs, output, and previews sit in inset bordered blocks. The plan header stays sticky while its activity scrolls, and the next plan takes over when the previous card ends.
- Assistant text and tool activity now render in chronological order. Consecutive tool calls group into one activity card, and assistant text between tools breaks the group.
- Stopping a run keeps the partial answer and completed tool work in history, then adds an `Interrupted at` marker with the stop timestamp. Restored sessions keep the marker and the partial work.
- Transient provider connection errors, timeouts, rate limits, and 5xx responses now reconnect automatically with exponential backoff for up to 60 minutes. Partial output stays visible during the wait, and the run only fails when the window expires.
- Spinners now rotate over 2.2 seconds and the streaming caret pulses over 3.2 seconds instead of using the default fast animations.
- Dark and light theme changes now use one whole-page view transition crossfade. The theme attribute and React theme state change together inside the transition, the preference is saved after the crossfade finishes, startup applies the saved theme without a transition, and reduced motion skips it.
- The right rail chat is now resizable from 440 px up to half the app window. The divider supports pointer drag, arrow keys, Home, End, and double click reset, and the chosen width persists across reloads.
- The plan explanation now starts at the progress bar edge and spans the full card width, so it no longer reads like a checklist row without a check.
- Plan-first behavior is now consistent. The prompt classifies every request as work or discussion, requires a plan at the start of every work request with no size exception, and the runtime blocks write, patch, command, commit, and attachment-copy tools until update_plan runs for the current run.
- Intermediate assistant narration is now nested in the plan activity in timestamp order with the tool actions. Only the final assistant conclusion stays outside the plan as a peer of the plan card.
- Stopping a run now persists every tool action that is not yet in SQLite, marks interrupted tools honestly, keeps the plan activity after reload, and writes a concise stop summary for the next continuation.
- The center pane now routes text to Monaco and non-code files to a dedicated viewer.
- Code and text viewing stay free. Non-code viewers and document attachments require the workspace pack. Image paste for coding context stays free.
- Content Security Policy allows local blob media while keeping scripts self-only.
- Preview catalogue now includes the paid viewer and attachment states.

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
