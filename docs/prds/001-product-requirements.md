# PRD 001: Product Requirements

- Product: Mayacode
- Owner: PT Mayastra Nawaloka Nusantara
- Status: Approved for implementation
- Version: 1.0
- Last updated: 2026-11-24

## 1. Summary

Mayacode is an open source desktop coding harness. It pairs a local project explorer with a focused AI chat surface and a read only source viewer, so a developer can read the real code and talk to a model in the same window. Every model connection is bring your own key (BYOK), and all state lives in a local SQLite database.

The product is the first harness of the company and the reference consumer of the Mayaagenticway rule and skill bundle. It ships for Linux first and keeps Windows as the next packaging target.

## 2. Problem

Developers switch between an editor, a terminal, a browser chat, and a file manager while asking a model for help. The context switch hides the code that matters and fragments conversation history across tools. Existing chat clients cannot show project files, and existing editors do not center the conversation when the developer is only reading.

Mayacode solves this with a single reading surface:

- The left rail always shows the opened project tree.
- The center is a calm chat surface by default.
- Opening a file turns the center into a read only Monaco viewer and moves chat to the right rail.
- Closing the file returns chat to the center.

## 3. Goals

- G1: Open a local folder in one action and browse it without an editor backend.
- G2: Converse with any OpenAI compatible provider configured by the user.
- G3: Read project source next to the conversation without losing chat context.
- G4: Persist projects, sessions, messages, providers, and preferences in local SQLite.
- G5: Install on Ubuntu from a single terminal command and bootstrap Mayaagenticway automatically.
- G6: Stay provider neutral: OpenCode Go, DeepSeek, OpenAI, and custom endpoints.
- G7: Keep the interface monochrome with first class light and dark themes.

## 4. Non goals

- NG1: A full text editor with write, save, and refactor operations in the first release.
- NG2: Multi window and multi project tabs in the first release.
- NG3: Cloud sync, accounts, or team collaboration.
- NG4: Windows packaging in the first release. Windows installer scaffolding is present, the packaged build is phase two.
- NG5: Built in telemetry or analytics.

## 5. Personas

- P1: Solo developer at a small studio who wants a reading focused AI companion.
- P2: Engineer reviewing an unfamiliar repository and asking for guided walkthroughs.
- P3: Maintainer of Mayaagenticway who needs the harness to consume the rule bundle without vendoring it.

## 6. Primary user journey

1. Launch Mayacode. The welcome surface asks the user to open a project.
2. The user selects a folder. Mayacode validates the folder, stores it, and renders the explorer on the left.
3. The center shows a chat surface with a prompt composer. The bottom bar shows the active provider and model.
4. The user sends a prompt. Tokens stream into the conversation.
5. The user clicks a file. The center becomes a read only Monaco viewer and the conversation moves to the right rail.
6. The user clicks the close control on the viewer, or deselects the file. The conversation returns to the center.
7. The user opens settings to manage providers, keys, models, and theme.
8. On the next launch, the last project and session are restored.

## 7. Functional requirements

### 7.1 Project lifecycle

- FR-01: On launch with no stored project, Mayacode shows a welcome surface with an open project action.
- FR-02: The open project action uses the native directory picker.
- FR-03: A project is valid when the directory exists, is readable, and resolves to a real path.
- FR-04: Projects are persisted with name, absolute path, and last opened timestamp.
- FR-05: Mayacode restores the most recently opened project and its most recent session on launch.
- FR-06: The user can switch projects from the sidebar at any time.
- FR-07: The explorer lists directories and files lazily, skips heavy generated folders, and never follows symlinks outside the project root. Manual and automatic refreshes preserve expanded folders, and the explorer re-lists the root plus expanded folders two seconds after the agent finishes a project file mutation.

### 7.2 Explorer and viewer

- FR-08: The explorer always occupies the left rail inside a project.
- FR-09: Directories expand and collapse. Files open on click.
- FR-10: The viewer renders file content in Monaco in read only mode.
- FR-11: The viewer detects the language from the file extension and falls back to plain text.
- FR-12: Files above 2 MB or files detected as binary are rejected with a clear message.
- FR-13: The viewer exposes the file path, line count, and a close control.
- FR-14: Only one file is open at a time in the first release.

### 7.3 Chat surface

- FR-15: With no open file, chat and composer occupy the center column with a readable measure.
- FR-16: With an open file, chat and composer occupy the right rail and the center holds the viewer.
- FR-17: The composer supports multi line input, Enter to send, Shift plus Enter for newline, clipboard image paste, and a stop control while streaming.
- FR-18: Assistant output renders Markdown with fenced code blocks.
- FR-19: Tool activity renders as compact status rows with tool name, target, and result state.
- FR-20: Errors render as a recoverable inline message with a retry action.
- FR-21: The composer shows the active provider, model, and context actions.

### 7.4 Sessions and history

- FR-22: Each project has many sessions. A session stores title, provider, model, and timestamps.
- FR-23: The first user message becomes the session title until the user renames it.
- FR-24: The sidebar lists project sessions ordered by recent activity.
- FR-25: The user can create, rename, and delete sessions.
- FR-26: Session messages survive application restart.
- FR-27: Deleting a project removes its sessions and messages after explicit confirmation.

### 7.5 Providers and models

- FR-28: Settings provides create, read, update, and delete for providers.
- FR-29: A provider stores name, base URL, API key, and optional headers.
- FR-30: API keys are encrypted at rest with the operating system key store through Electron safeStorage.
- FR-31: The renderer never receives a plaintext API key. It receives a masked value and a presence flag.
- FR-32: Mayacode ships presets for OpenCode Go, DeepSeek, and OpenAI. Presets are editable and removable.
- FR-33: Models are discovered at runtime from the provider model list endpoint.
- FR-34: The model picker groups models by provider and remembers the last selection per session.
- FR-35: A connection test reports unauthorized, unreachable, and invalid response states distinctly.

### 7.6 Agent behavior

- FR-36: The agent runs in the Electron main process. The renderer only receives typed events.
- FR-36a: The runtime imposes no artificial assistant turn limit. Provider limits, the stop control, and context management govern run length.
- FR-37: The agent receives Mayaagenticway rules when the bundle is installed.
- FR-38: The agent can list directories, read files, and search text inside the project.
- FR-39: Any file mutation tool requires explicit user approval in the renderer.
- FR-40: Tool execution is confined to the project root using resolved real paths.
- FR-41: The runtime records token usage when the provider reports it.
- FR-42: The user can stop a run. Stopping aborts the request and preserves partial output.

### 7.7 Theme and platform integration

- FR-43: Light and dark monochrome themes are available and persisted.
- FR-44: The theme follows the system preference on first launch.
- FR-45: The window is frameless with custom window controls on Linux.
- FR-46: The application supports keyboard navigation for the explorer, session list, composer, and dialogs.
- FR-47: Every model turn records input and output token counts and displays them with the turn.
- FR-48: The composer shows a context usage bar against the active model context window.
- FR-49: When context usage reaches 80 percent of the model window, the next send compacts the conversation before calling the model.
- FR-50: The user can compact context manually at any time between runs.
- FR-51: A compaction summary preserves the objective, constraints, decisions, files, commands, tool outcomes, errors, open tasks, and next steps.
- FR-52: A provider connection failure or a user stop keeps the partial assistant output, marks it interrupted, and lets the user continue from there.

## 8. Non functional requirements

- NFR-01: Cold start under 3 seconds on a modern laptop with an SSD.
- NFR-02: Idle CPU under 2 percent and idle memory under 400 MB with a project open.
- NFR-03: UI interactions respond within 100 ms. Layout transitions complete within 220 ms.
- NFR-04: No network request is made until the user sends a prompt or tests a provider.
- NFR-05: No secrets appear in logs, crash reports, or renderer bundles.
- NFR-06: `contextIsolation` is enabled, `nodeIntegration` is disabled, and `sandbox` is enabled for the renderer.
- NFR-07: All IPC channels are typed and validated in the main process.
- NFR-08: The renderer enforces a Content Security Policy that blocks remote script execution.
- NFR-09: A production build is reproducible from a frozen lockfile.
- NFR-10: The application runs offline except for provider calls and the optional Mayaagenticway bootstrap during installation.
- NFR-11: Every release artefact is built from the tagged source and installed through the provided scripts.

## 9. Success metrics

- M1: A new user opens a project and sends a first prompt in under 60 seconds.
- M2: Switching between a file and chat never loses conversation scroll position.
- M3: A Linux installation from a clean Ubuntu machine completes with `bash scripts/sh/install.sh` without manual steps.
- M4: Zero secrets committed to the repository, verified by a pre release scan.
- M5: All automated tests pass on every release candidate.

## 10. Constraints

- C1: Linux Ubuntu is the only supported installer target in the first release.
- C2: Mayaagenticway is an external repository. Mayacode must not vendor its rules or skills.
- C3: The application must remain usable with any OpenAI compatible provider.
- C4: The project is open source under the MIT license.

## 11. Release plan

- R1: PRD, architecture, and design documentation.
- R2: Application scaffold, persistence, provider registry, and agent runtime.
- R3: Workspace interface, themes, and accessibility.
- R4: Debian packaging, installers, and Mayaagenticway bootstrap.
- R5: End to end verification with visual evidence and branch publication.

## 12. Open questions

- Q1: Should file mutation tools ship enabled by default or behind a settings toggle? Default: enabled with per call approval.
- Q2: Should Windows package as NSIS or MSI? Default: NSIS, decided in phase two.
- Q3: Should sessions support export to Markdown? Candidate for the next release.
