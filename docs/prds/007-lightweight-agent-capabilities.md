# PRD 007: Lightweight Agent Capabilities

- Product: Mayacode
- Status: Implemented
- Version: 1.0
- Last updated: 2026-11-24

## 1. Objective

Reach high end monolith productivity without adding language servers, a bundled browser engine, database indexes, or heavy native dependencies. Mayacode stays a small Electron application that uses the runtime it already ships.

## 2. Design principles

- Use Electron Chromium for previews. No second browser runtime.
- Use the system Git binary. No Git library.
- Use exact text patches for edits. No AST parser per language.
- Use on demand symbol scanning. No persistent symbol index and no language server.
- Keep the terminal guarded by approvals and a trust policy.
- Keep every feature usable offline except provider calls.

## 3. Delivered capabilities

| Capability | Implementation | Added weight |
| --- | --- | --- |
| Surgical edits | `apply_patch` with exact text replacements and a unified diff | negligible |
| Git workflow | `git_status`, `git_diff`, `git_log`, `git_commit` through the system binary | negligible |
| Terminal | `run_command` with approval, output streaming, timeout, process tree kill, environment scrubbing | negligible |
| Local preview | Hidden Electron BrowserWindow, internal static server for project HTML, screenshot, DOM text, console warnings | none beyond Electron |
| Code navigation | `search_symbols` regex scanner for TypeScript, JavaScript, Python, Go, Rust, PHP, Java, C#, Ruby, Swift, Lua | negligible |
| Approval friction | Trusted command prefixes in Settings with shell operator and absolute path rejection | negligible |

## 4. Why no LSP

Language servers add hundreds of megabytes per language, separate processes, workspace indexes, and platform specific binaries. For a monolith this increases install size, memory pressure, and failure surface. Mayacode instead combines:

1. Literal text search for text and configuration.
2. Regex symbol search for declarations across languages.
3. File reads with explicit line ranges.
4. Terminal commands for compiler, typechecker, and test feedback.
5. Preview capture for rendered UI.

This covers navigation and verification without a language server. Compiler output remains the source of truth for type errors.

## 5. Preview design

- `path` serves a project HTML file through an internal loopback static server.
- `url` accepts only localhost, 127.0.0.1, or ::1. Remote URLs and credentials are rejected.
- The hidden window uses sandbox, context isolation, and no Node integration.
- The tool returns title, body text, page size, console warnings, and captures a JPEG screenshot.
- The screenshot appears in the tool card while the run is active. The text remains in history after restart.

## 6. Trusted commands

- Default trusted prefixes: `git status`, `git log --oneline`, `pwd`.
- Users can edit the list under Settings, Safety.
- Auto-approval applies only when the command matches a prefix, contains no shell operators (`;`, `&`, `|`, backticks, `$`, `<`, `>`, backslash, newline), and contains no absolute path.
- Write tools, patches, git commits, and all other commands still require approval.

## 7. Weight budget

- No new runtime dependency for patch, Git, symbols, or preview.
- Preview uses the existing Electron Chromium process.
- Symbol scanning is capped at 3,000 files, 512 KB per file, and 100 results.
- Preview screenshots are JPEG quality 72 and capped by the hidden window viewport.
- Terminal output is capped at 100,000 characters.

## 8. Acceptance

- A complex monolith can be read, patched, tested, previewed, and committed without a language server.
- Safe read-only commands do not interrupt the flow.
- Every mutating action remains observable and approved.
- The application remains a single Electron dependency tree with the Deb package size effectively unchanged.
