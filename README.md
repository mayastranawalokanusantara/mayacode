# Mayacode

Mayacode is a monochrome, local first AI coding harness for Linux. It pairs a project explorer with a focused chat surface and a read only viewer, so you can read real code, documents, and media while talking to a model in the same window.

- The left rail always shows the opened project.
- With no file open, chat takes the center.
- Opening a file turns the center into a Monaco viewer and moves chat to the right rail.
- Closing the file returns chat to the center.
- The right rail chat is resizable from 440 px up to half the window, with a draggable divider and remembered width.
- Provider keys stay on your machine. History lives in local SQLite.
- Global rules and skills come from [Mayaagenticway](https://github.com/mayastranawalokanusantara/mayaagenticway).

## Preview

![Mayacode workspace](./docs/preview/screenshots/03-chat-light.png)

More states, including dark theme and the split viewer, live in the [visual catalogue](./docs/preview/allpages.md).

## Status

Version 0.4.0 targets Ubuntu 24.04 and newer on x86_64. Windows packaging is planned for the next release.

## Features

- Open any local folder and browse it with a lazy, read only explorer.
- Explorer refreshes automatically two seconds after the agent finishes a project file mutation, re-listing the root and expanded folders while keeping them open; manual refresh also preserves expansion.
- Read source with Monaco in a dedicated viewer without leaving the conversation.
- Open Markdown files and switch between source and a rendered result view with one button.
- Chat with streaming output, tool activity rows, Markdown rendering, clipboard image paste, file picker, and drag and drop attachments.
- The agent treats every work request as plan-first, with a visible plan card, completed checks, an active step, pending circles, and a live progress bar. Pure discussion skips the plan. A runtime guard blocks work tools until the current run has a plan.
- Intermediate narration and tool actions nest under the plan in timestamp order, and the plan header stays pinned while that activity scrolls. Only the final conclusion stays outside the plan. Stopping a run records every tool action that already happened.
- Assistant text and tool activity render in timestamp order, so work and explanation interleave instead of stacking into one activity block.
- Stopping a run keeps the partial answer and finished tool work in place, then adds an `Interrupted at` marker with the stop time.
- Streamed text is batched to animation frames, Markdown and tool rows are memoized, and chat plus preview keep stable scrollbar gutters.
- Search the public web with the `search_web` agent tool through a configurable TinyFish-compatible Search API, seeded with the TinyFish base URL and queued to stay within the 30 searches per minute free tier. The agent decides from the request when search or external sources are needed, with no keyword trigger.
- Download public HTTP(S) files such as free-to-use images or open-access papers into temporary storage first, then place them into the project with approval through `save_download`, read temporary text references, and remove temporary downloads with `delete_download`.
- Stage attachments in a private temp area and copy them into the project with explicit approval through `save_attachment`.
- Preview PDF, DOCX, PPTX, XLSX, CSV, images, video, and audio in the center pane. Zoom image previews with toolbar buttons or the mouse wheel, then drag to pan while zoomed and reset back to fit.
- Per turn token counts, a live context usage bar, and a manual Compact action.
- Automatic context compaction near the model window limit with a complete structured handoff.
- No artificial assistant turn cap. Provider limits and the stop control govern run length.
- Transient provider drops reconnect with exponential backoff for up to 60 minutes while partial output stays visible. Manual stops keep the partial answer and add a timestamped marker.
- Spinners and streaming carets animate at a calm pace instead of flashing. Spinners rotate over four seconds with centered transforms and the streaming caret pulses gently over 5.2 seconds.
- Bring your own key for OpenCode Go, DeepSeek, OpenAI, or any OpenAI compatible endpoint.
- Discover models at runtime from the provider model list.
- Keep projects, sessions, messages, providers, and preferences in SQLite.
- Switch between monochrome light and dark themes with one coordinated whole-page crossfade.
- Approve agent file writes explicitly, or enable Always Allow for file changes and terminal commands. Settings > Safety applies the change immediately, with one master switch for every action or granular toggles.
- Load Mayaagenticway rules and skills without vendoring them into this repository.
- Sign in with Google through Mayacode Platform and browse separate premium features and premium skills with monthly prices.
- Start a seven day trial only when you press Try, then install the signed bundle while access is active.
- Remove premium skills automatically when access expires, is revoked, or the account signs out.
- List every known premium skill in the agent instructions and `list_skills`, with locked premium skills priced and unloadable. Premium features stay in their own catalog section and unlock workspace capabilities without installing into the agent.
- Show a short `reading skill <name>` indicator when the agent loads a skill, while keeping the skill body out of the chat, and expose each skill base directory plus bundled references and scripts through `load_skill`.
- Paid Document and Media Workspace pack unlocks every non-code viewer and document attachment action. Code and text viewing, plus screenshot paste for coding context, stay free.

## Premium skills and features

Premium skills and premium features are sold on Mayacode Platform, a closed control plane. The desktop app never contains the premium source. Open the premium catalog from the title bar, sign in with Google in the system browser, then activate a feature or install a skill with active access.

The catalog separates Premium features from Premium skills. Features unlock capabilities inside Mayacode and show activation state instead of install controls. Skills install into the agent while access is active. The platform keeps matching `skills` and `features` arrays and grant resource types so web dashboards, admin grants, and the desktop catalog stay aligned.

The Document and Media Workspace premium feature is the entitlement for PDF, DOCX, PPTX, XLSX, CSV, image, video, and audio viewers. It also unlocks document attachments. Image paste for coding screenshots stays free, and code or text files always open without a subscription.

Current launch catalog includes 25 premium skills such as PRD Master, Everything Workflow, LaTeX Engineering, Scopus Writing, DOCX Editing, and the verification flagship, plus 1 premium feature: Document and Media Workspace.

```text
${XDG_DATA_HOME:-$HOME/.local/share}/mayacode/premium-skills
```

The app verifies the size, SHA-256, ZIP structure, and paths before extracting. Entitlement and catalog sync runs automatically at launch, when the premium catalog screen opens, on window focus, when the window becomes visible or comes back online, and every six hours. Expired, revoked, or signed out skills are removed at the next sync. The workspace feature entitlement is cached with the catalog so the paid viewers keep working offline until the access window ends.

The hosted platform default is `https://mayacodeplatform.mayastranawaloka.com`. Existing stored local defaults (`http://127.0.0.1:58122` and `http://localhost:58122`, plus legacy port `8080`) migrate to the hosted domain once without overriding a later custom choice.

Override the platform origin for local platform development or a private deployment:

```bash
MAYACODE_PLATFORM_URL=http://127.0.0.1:58122 npm run dev
```

The full app contract is documented in the platform repository at `docs/APP-INTEGRATION.md`.

## Requirements

- Ubuntu 24.04 or 26.04, x86_64 for the supported package
- Windows 10 and 11 x64 support is scaffolded and not yet released
- Node 22 or newer only when building from source
- A provider API key for the model you want to use

## Install

Terminal install:

```bash
curl -fsSL https://raw.githubusercontent.com/mayastranawalokanusantara/mayacode/main/scripts/sh/install.sh | bash
```

From a checkout:

```bash
bash scripts/sh/build.sh
bash scripts/sh/install.sh
```

The installer removes a previous package, installs the new Debian package, and then installs Mayaagenticway through its own installer. Use `--no-agenticway` to skip the rules bootstrap or `--agenticway-dir <path>` to use a local rules checkout.

Install and build steps show a compact progress bar instead of full tool output. The complete log is written to `/tmp/mayacode-install-<timestamp>.log` and is printed when a step fails. Set `MAYACODE_VERBOSE=1` to stream command output live.

Installed paths:

```text
/opt/Mayacode/mayacode                  application binary
/usr/bin/mayacode                       command line entry point
/usr/share/applications/mayacode.desktop
${XDG_DATA_HOME:-$HOME/.local/share}/mayacode/mayacode.db
${XDG_DATA_HOME:-$HOME/.local/share}/mayaagenticway
${XDG_DATA_HOME:-$HOME/.local/share}/mayacode/premium-skills
```

## Development

```bash
npm ci --ignore-scripts
node node_modules/electron/install.js
npm run dev
```

Useful scripts:

```bash
npm run typecheck
npm test
npm run build
npm run e2e
bash scripts/sh/build.sh
```

## Providers

Mayacode seeds three presets on first launch:

| Preset | Base URL |
| --- | --- |
| OpenCode Go | `https://opencode.ai/inference/go/openai/v1` |
| DeepSeek | `https://api.deepseek.com/v1` |
| OpenAI | `https://api.openai.com/v1` |

Add a key in Settings, then pick a model in the composer. Any endpoint that supports `GET /models` and `POST /chat/completions` works through a custom provider.

Keys are encrypted with the operating system key store when available. On systems without a keyring, Mayacode falls back to AES-256-GCM with a `0600` key file in the application data directory. Plaintext keys are never written to SQLite, logs, or the renderer.

OpenCode Go requires a stable `x-opencode-session` header. Mayacode sends it per conversation together with a `mayacode/<version>` user agent.

## Web search and downloads

Mayacode includes a read-only `search_web` tool backed by a TinyFish-compatible Search API. The default base URL is `https://api.search.tinyfish.ai`, seeded automatically on first start. Open Settings > Search to change the base URL, paste a search API key, reset the URL to TinyFish, or test the saved configuration. The API key is encrypted on this machine and only the main process sends it as the `X-API-Key` header.

The agent instructions always include the search and download tools and tell the model to decide from the request whether fresh or external information, documentation, papers, or assets would help. There is no keyword trigger. Every request gets the same capability awareness, and the model can call `search_web` without asking for permission or announcing that it cannot browse.

The TinyFish free tier allows 30 searches per minute. The main process queues search requests in a sliding 60 second window so the tool stays inside that limit, and reports upstream rate limit or quota errors clearly. The tool supports query intent, web, news, or research paper modes, recency windows, domain filters, location, and language. Search output is cached only in the normal conversation history; the agent is instructed to cite real result URLs and treat web content as untrusted.

Download tools use a temp-first lifecycle. `download_url` fetches a public HTTP(S) file into `${TMPDIR:-/tmp}/mayacode-downloads` with 0600 file permissions, blocks localhost, private, link-local, and credential-bearing URLs across redirects, and limits files to 50 MB. `list_downloads` recovers temporary download IDs, `read_download` reads UTF-8 text references, and `delete_download` removes temporary files. `save_download` copies a temporary download into the project at a relative path with plan and approval checks, then removes the temporary copy. Stale temporary downloads are cleaned up at startup. Override the temp location for isolated local tests with `MAYACODE_DOWNLOAD_HOME`.

## Rules and skills

Mayaagenticway is an independent repository. Mayacode reads `AGENTS.md` from the installed bundle, builds a skill index, and lets the agent load a full skill on demand through the `load_skill` tool. The response includes the skill base directory and bundled file list, and an optional relative `file` argument lets the agent read references, templates, and scripts inside that skill folder with path containment and size checks.

Resolution order:

1. `MAYACODE_AGENTICWAY_HOME`
2. `MAYAAGENTICWAY_HOME`
3. `${XDG_DATA_HOME:-$HOME/.local/share}/mayaagenticway`

The application never embeds the rules. If the bundle is missing, Mayacode still works with built in guidance and reports `Rules not installed`.

## Security model

- `contextIsolation` enabled, `nodeIntegration` disabled, renderer sandboxed.
- All provider traffic runs in the Electron main process.
- The renderer receives masked key previews only.
- File reads and writes are confined to the project root with real path checks.
- `.git` is never readable or writable by the agent.
- Agent writes require explicit approval and time out as denied after 120 seconds.
- A guarded terminal tool runs commands inside the project with per command approval, environment scrubbing, output limits, and process tree termination.
- Surgical `apply_patch` edits, Git status/diff/log/commit tools, and lightweight symbol search without a language server.
- Local page preview uses the bundled Electron Chromium, captures a screenshot, DOM text, and console warnings.
- Read-only command prefixes can be trusted in Settings to reduce approval friction while keeping writes and commits guarded.
- Attachments are staged with 0600 permissions, sanitized names, and a 25 MB per-file limit. Document attachments and non-code viewers require the workspace entitlement.
- Web downloads are staged in temporary storage with 0600 permissions, sanitized names, a 50 MB cap, redirect validation, and blocks on local, private, link-local, and credential-bearing URLs. Downloaded files are untrusted data and are never executed automatically; placing one in the project requires approval.
- PDF, DOCX, PPTX, spreadsheets, images, video, and audio render locally. User files are never uploaded to a third party and macros are not executed.
- Linux is the supported package today. Windows terminal, path, icon, NSIS, build, and install scaffolding is present for the next release.
- Every write shows an expanded line diff. Additions use translucent green, removals use translucent red, and other tool output stays collapsed.
- Logs redact bearer tokens and key shaped strings.

## Architecture

The source follows a semantic atomic layout:

```text
src/main       Electron main process, SQLite, providers, agent runtime
src/preload    typed context bridge
src/renderer   React 19 interface
src/shared     contracts shared by all processes
docs/prds      product, architecture, agent, interface, and packaging specs
```

Design decisions and contracts live in [`docs/prds`](./docs/prds).

## Testing

Unit tests run with Vitest. End to end tests launch the real Electron window with Playwright against a local mock provider, a fake platform, a fake TinyFish-compatible search endpoint, and a fake download endpoint, so no credentials are required in CI. The suite covers paid and locked viewers, attachment staging, PDF, DOCX, PPTX, spreadsheet, image zoom and pan, audio, viewer paywall states, search settings, the `search_web` agent tool, and temp-first download save and cleanup flows. Visual evidence is stored under `docs/preview`.

```bash
npm test
npm run e2e
```

## License

MIT. Copyright (c) 2026 Mayastra Nawaloka Nusantara.
