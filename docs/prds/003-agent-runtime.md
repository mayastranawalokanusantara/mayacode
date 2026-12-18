# PRD 003: Agent Runtime, Providers, and Mayaagenticway

- Product: Mayacode
- Status: Approved for implementation
- Version: 1.0
- Last updated: 2026-11-24

## 1. Purpose

This document specifies how Mayacode talks to models, how a run executes, how tools are authorized, and how the Mayaagenticway bundle is loaded without being vendored into this repository.

## 2. Provider model

### 2.1 Provider record

```ts
type Provider = {
  id: string;
  name: string;
  baseUrl: string;
  apiKeyCipher: string | null;
  extraHeaders: Record<string, string>;
  presetKey: string | null;
  createdAt: string;
  updatedAt: string;
};
```

The renderer receives a reduced view:

```ts
type ProviderView = {
  id: string;
  name: string;
  baseUrl: string;
  hasKey: boolean;
  maskedKey: string | null;
  extraHeaders: Record<string, string>;
  presetKey: string | null;
  isEditable: boolean;
};
```

### 2.2 Presets

| Preset key | Name | Base URL | Notes |
| --- | --- | --- | --- |
| `opencode-go` | OpenCode Go | `https://opencode.ai/inference/go/openai/v1` | Requires `x-opencode-session` per conversation |
| `deepseek` | DeepSeek | `https://api.deepseek.com/v1` | OpenAI compatible |
| `openai` | OpenAI | `https://api.openai.com/v1` | Responses API is not used |

Presets are seeded on first launch without keys. A preset can be edited, renamed, or deleted. Deleting a preset does not remove models already cached for other providers.

Custom providers are allowed. Any endpoint that implements `GET /models` and `POST /chat/completions` is compatible.

### 2.3 Key handling

- Keys are encrypted with `safeStorage.encryptString` when the OS key store is available and stored as base64 in `providers.api_key_cipher` with an `os:` prefix.
- When the OS key store is unavailable, keys are encrypted with AES-256-GCM using a random 32 byte key file with mode `0600` in the application data directory and stored with a `local:` prefix.
- The decrypted value never leaves the main process.
- Decryption happens only inside the main process at request time.
- The renderer receives `hasKey` and a masked preview such as `oc_sk_....MsX`.
- Updating a provider without a new key keeps the stored key.
- Clearing a key is explicit through a dedicated action.
- Logs redact `Authorization`, `api-key`, and any value matching `sk-`, `oc_sk-`, or a bearer header.
- A pre release scan rejects any committed key material.

### 2.4 Model discovery

- `GET {baseUrl}/models` with the decrypted key.
- The parser accepts the OpenAI envelope `{ data: Model[] }` and a bare array.
- Fields read: `id`, `name`, `display_name`, `context_window`, `context_length`.
- Models are cached in `provider_models` with `fetched_at`.
- The UI refreshes on demand and on provider creation.
- If discovery fails, the error is surfaced with the provider name and HTTP status.
- The model picker always allows manual model entry as a fallback.

### 2.5 Connection test

`providers:test` performs `GET /models` with a 15 second timeout and maps results:

- `401` or `403` to `UNAUTHORIZED`
- DNS and TCP failures to `PROVIDER_UNREACHABLE`
- Non JSON bodies to `PROVIDER_ERROR`
- Success to `{ ok: true, modelCount }`

## 3. Run lifecycle

### 3.1 Inputs

```ts
type ImageAttachment = {
  id: string;
  dataUrl: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';
  name: string;
};

type SendMessageInput = {
  sessionId: string;
  text: string;
  activeFilePath?: string | null;
  images?: ImageAttachment[];
};
```

The main process:

0. Validates up to four images, each at most 5 MB, and requires text or at least one image.
1. Loads the session and its project.
2. Loads the provider and decrypts the key.
3. Resolves the model from the session, or falls back to the default model in preferences.
4. Builds the agent instructions.
5. Builds tools scoped to the project.
6. Creates a provider client with a per run `AbortController`.
7. Streams the run and emits events to the renderer.

### 3.2 Agent construction

```ts
const provider = new OpenAIProvider({
  apiKey,
  baseURL,
  useResponses: false,
  defaultHeaders: {
    'User-Agent': `mayacode/${appVersion}`,
    'x-opencode-session': session.id,
    ...extraHeaders,
  },
});

const runner = new Runner({
  modelProvider: provider,
  modelSettings: { temperature: 0.2 },
});

// Runs are not capped by a turn limit. Provider limits still apply.
const result = await runner.run(agent, [], { session, stream: true, maxTurns: null });

const agent = new Agent({
  name: 'Mayacode',
  model,
  instructions,
  tools,
});
```

- `setTracingDisabled(true)` is called once at startup.
- `useResponses: false` keeps compatibility with OpenAI Chat Completions providers.
- The `x-opencode-session` header is only sent to providers created from the OpenCode Go preset. For other providers, session headers come from `extraHeaders`.
- The run passes a SQLite backed `Session` implementation so the SDK persists and replays history.

### 3.3 Session persistence

`SqliteAgentSession` implements the Agents SDK `Session` interface:

- `getSessionId()` returns the Mayacode session id.
- `getItems(limit?)` returns stored `AgentInputItem` payloads in sequence order.
- `addItems(items)` inserts one row per item in a transaction and derives display fields.
- `popItem()` deletes the last row and returns its payload.
- `clearSession()` deletes all rows for the session.

Display derivation:

- `message` with role `user` maps to role `user`.
- `message` with role `assistant` maps to role `assistant`.
- `function_call` maps to role `tool` with `toolCalls`.
- `function_call_result` maps to role `tool` with `toolCallId` and serialized output.
- Unknown item types are stored but hidden from the UI.

The UI reads messages from the same table. Persistence and rendering therefore cannot drift.

### 3.4 Streaming events

| SDK event | UI event |
| --- | --- |
| `raw_model_stream_event` with output text delta | `text_delta` |
| raw reasoning delta when present | `reasoning_delta` |
| `run_item_stream_event` with tool call started | `tool_started` |
| tool result | `tool_finished` |
| `update_plan` tool call | `plan_updated` with the persisted plan |
| model response completion | `turn_usage` with per turn input and output tokens |
| run completion | `run_finished` with usage |
| retryable failure | `connection_retrying` with attempt, delay, and next retry time |
| retry attempt starting | `connection_restored` |
| abort | `run_cancelled` |
| error | `run_failed` |

Only one active run per session is allowed. A second send while streaming is rejected with `RUN_IN_PROGRESS`.

Plan state:

- The system prompt asks the agent to classify the request as work or discussion. Every work request must call `update_plan` before any other tool, with no size exception. Pure discussion answers directly without a plan.
- The runtime tracks a per-run plan flag. `write_file`, `apply_patch`, `run_command`, `git_commit`, and `save_attachment` return a plan-required error until `update_plan` runs. Read-only inspection tools remain available.
- `update_plan` accepts 1 to 12 short steps and at most one `in_progress` step.
- The runtime persists the plan per session and emits `plan_updated` so the interface updates immediately.
- `update_plan` calls never render as tool rows. The plan block is the only visible surface.

### 3.5 Cancellation

- Each run owns an `AbortController`.
- `chat:stop` aborts the controller and resolves the run as cancelled.
- Partial assistant text already persisted by the SDK remains in history.
- The runtime persists text collected during the active model turn when the SDK has not stored it yet.
- The runtime appends a display only system marker with the stop timestamp. The marker is excluded from model input.
- The UI keeps partial text and finished tool rows, then shows an `Interrupted at <time>` divider.

Connection recovery:

- Retryable failures are network and connection errors, timeouts, 408, 425, 429, and 5xx responses including 529.
- Auth, validation, path, approval, and application errors are never retried.
- Retry delays start at 2 seconds and double to a 30 second cap.
- The reconnect window is 60 minutes from the first retryable failure. Real progress resets the window and the backoff.
- The runtime keeps the latest partial text in the streaming state while waiting. The first text from the next attempt replaces it, so duplicate attempts never stack in the transcript.
- A manual stop during the wait or a retry request persists the latest partial text and adds the interruption marker.
- On stop or failure, any tool activity not already stored in SQLite is written as a display-only plan activity snapshot plus a real system summary. Interrupted running tools are marked failed with an interrupted detail. The summary is included in the next model input, while the snapshot is stripped from it.
- When the window expires, the runtime persists the latest partial text, adds the interruption marker, and emits `run_failed` with a 60 minute message.

## 3.6 Token accounting and context compaction

Token accounting:

- Every `response_done` event records `inputTokens` and `outputTokens` for that model turn.
- The runtime emits `turn_usage` and persists the counts on the first assistant or tool row produced by that turn.
- The latest input token count is stored on the session as the current context usage.
- The renderer shows a token badge per turn and a context bar above the composer using the model context window from the provider catalog.

Compaction trigger:

- Automatic when stored context usage is at least 80 percent of the known model context window and the user sends a new prompt.
- Manual through `chat:compact`, which is rejected while a run is active.
- Unknown context windows disable automatic compaction but keep manual compaction available.

Compaction procedure:

1. Build a readable transcript from stored messages, including user text, assistant text, image names, tool calls with arguments, and tool results.
2. Clip the transcript to a budget derived from the model window so the summary request fits.
3. Call the active provider with a dedicated compactor system prompt.
4. Require a structured Markdown handoff with objective, constraints, decisions, files and symbols, commands and tool outcomes, errors and fixes, open tasks and ordered next steps, and facts to preserve.
5. Persist the summary as a compaction marker message. The marker payload is a user message containing the handoff, so the next model call sees it as authoritative context.
6. Replay only items from the latest compaction marker onward.
7. Reset stored context usage to the estimated summary size, then let the next provider response correct it.
8. Emit `compaction_started`, `compaction_finished`, or `compaction_failed` so the interface can show progress and the summary card.

Interruption rules:

- When a stream fails after emitting text, the runtime persists the partial assistant text with an `interrupted` flag.
- The interface shows the partial text with an `Interrupted` label and a recovery message.
- The next user message continues from the preserved output.

Compaction rules:

- Never invent paths, commands, results, or decisions.
- Preserve exact file paths, symbols, versions, numbers, and error strings.
- Merge an earlier summary when one exists.
- Exclude secrets, tokens, and passwords.

## 4. Instructions composition

The system instructions are assembled in this order:

1. Product identity and behavior contract.
2. Workspace facts: project name, absolute path, active file if any.
3. Mayaagenticway global rules from `AGENTS.md`.
4. Project level `AGENTS.md` if present at the project root.
5. Skill index from Mayaagenticway.
6. Tool usage policy and approval policy.

Composition rules:

- Global rules are included before project rules so project rules take precedence.
- Total instruction size is capped at 90,000 characters. When exceeded, the project rules and skill index are preserved and the global rules are truncated with a marker.
- The runtime never invents rules when the bundle is absent. It shows a warning in the UI and continues with built in guidance.

## 5. Mayaagenticway integration

### 5.1 Location

Resolution order:

1. `MAYACODE_AGENTICWAY_HOME` environment variable.
2. `${XDG_DATA_HOME:-$HOME/.local/share}/mayaagenticway`.

The directory must contain `AGENTS.md` and a `skills/` folder to be considered installed.

### 5.2 Reading

- `agenticway-loader.ts` reads `AGENTS.md`.
- It scans `skills/*/SKILL.md` frontmatter for `name` and `description`.
- It exposes a skill index to the model, not the full text of every skill.
- The agent can call `load_skill` with a skill name to read the full `SKILL.md` on demand. The response appends the skill base directory and a compact list of bundled files. An optional relative `file` argument reads a bundled reference or script inside the skill folder, rejecting absolute paths, traversal, `.git`, symlinks that escape the folder, binary files, and files over 512 KB.
- Skill paths are resolved inside the bundle and cannot escape it.

### 5.3 Ownership boundaries

- Mayacode does not include Mayaagenticway files in its source tree or build artefacts.
- The repository contains no copy of the rules.
- Installation fetches the bundle from its own repository.
- The application degrades cleanly when the bundle is missing.

## 6. Tool definitions

All tools run in the main process inside the project root.

| Tool | Input | Behavior |
| --- | --- | --- |
| `list_directory` | `{ path?: string }` | Lists up to 500 entries with type and size, skips generated folders |
| `read_file` | `{ path: string, startLine?: number, endLine?: number }` | Returns numbered lines, max 400 lines per call, 2 MB file cap |
| `search_text` | `{ query: string, path?: string, maxResults?: number }` | Literal, case insensitive search over text files, max 100 results |
| `write_file` | `{ path: string, content: string }` | Requires approval with a unified diff, writes only inside the project, creates parent directories, returns the diff for display |
| `run_command` | `{ command, cwd?, timeoutSeconds? }` | Requires approval unless the command matches the trusted read-only policy, runs in the project root or a subdirectory, uses bash on Linux, zsh on macOS, PowerShell on Windows, kills the process tree on timeout or stop |
| `apply_patch` | `{ path, edits }` | Exact text replacements with ambiguity checks, approval, and a unified diff |
| `search_symbols` | `{ query, maxResults? }` | On demand regex symbol search without a language server |
| `search_web` | `{ query, purpose?, domainType?, recencyMinutes?, includeDomains?, excludeDomains?, location?, language? }` | Search the public web through the configured TinyFish-compatible Search API, returning ranked titles, URLs, and snippets with a 30 request per minute client-side sliding window |
| `download_url` | `{ url, filename? }` | Download a public HTTP(S) file to temporary storage first with 0600 permissions, a 50 MB cap, sanitized filename, and blocks on local, private, link-local, and credential-bearing URLs across redirects |
| `list_downloads` | `{}` | List temporary downloaded files with download IDs, names, sizes, content types, and source URLs |
| `read_download` | `{ id }` | Read a UTF-8 text download from temporary storage without moving it into the project |
| `save_download` | `{ id, path }` | Requires a plan and explicit approval; copies a temporary download into the project at a relative path and removes the temporary copy after success |
| `delete_download` | `{ id }` | Remove a temporary download after temporary reference use or when no longer needed |
| `git_status`, `git_diff`, `git_log` | small parameter objects | Read only Git inspection through the system binary |
| `git_commit` | `{ message, files? }` | Stages files or the project and commits after approval. Never pushes |
| `preview_page` | `{ path? , url? , width?, height?, waitMs? }` | Captures a hidden Electron preview of a project HTML file or a loopback URL |
| `load_skill` | `{ name: string, file?: string }` | Reads a Mayaagenticway skill by name, or one bundled file inside its folder |
| `update_plan` | `{ explanation?, steps }` | Persists the visible plan and emits `plan_updated`; hidden from tool rows |

Tool output policy:

- Command output is capped at 100,000 characters.
- The terminal environment removes token, secret, password, key, credential, auth, cookie, and session variables before spawn.
- Commands time out after 120 seconds by default and 300 seconds maximum.
- Outputs are plain text with a hard cap of 100,000 characters.
- Binary and oversized files return a structured refusal instead of content.
- Failures return a short reason so the model can correct itself.

## 7. Approval policy

- Read only tools execute without approval.
- `run_command` requires approval unless the command matches a trusted prefix and contains no shell operators or absolute paths. The approval card shows the exact command, working directory, and timeout.
- `apply_patch`, `write_file`, `git_commit`, and `save_download` always require approval. Download saving also requires an active plan, reuses the approval bridge file copy flow, and removes the temporary copy after a successful copy.
- `write_file` sends `agent:approval-request` to the renderer and waits up to 120 seconds.
- The approval request includes path, byte size, a unified diff against the current file, and a content preview capped at 2,000 characters.
- The diff marks additions and removals and is expanded by default in the approval dialog.
- Denial returns a tool result stating that the user denied the write.
- Timeout is treated as denial.
- Only one approval can be pending per run.
- Approvals are scoped to a single call and never remembered.

## 8. Failure handling

| Condition | Behavior |
| --- | --- |
| No provider configured | Composer disabled with a prompt to add a provider |
| Provider has no key | Composer disabled with a prompt to add a key |
| Model missing | Model picker opens and the run does not start |
| Unauthorized | Inline error with a link to provider settings |
| Network failure | Auto reconnect for up to 60 minutes. If the window expires, inline error with partial text kept and marked interrupted |
| Context length error | Inline error that suggests a smaller context or a new session |
| Aborted | Partial output is persisted and marked interrupted, stop state clears |
| Tool error | Tool row shows failure, run continues |

## 9. Privacy

- No telemetry, crash reporting, or analytics.
- Only the active provider receives prompt content. When the agent calls `search_web`, the query and filters are sent to the search API base URL configured in Settings > Search using its stored API key in the `X-API-Key` header; project files are never sent automatically.
- When the agent calls `download_url`, only the requested public URL is contacted. Downloads are staged in the OS temporary download directory first with 0600 permissions, never written directly into the project. Stale temporary downloads are cleaned up on startup, and temporary copies are removed after `save_download` succeeds or `delete_download` runs.
- Embedding the rules is local. No rule content is uploaded anywhere except as part of the prompt to the selected provider.
- The application never sends file contents unless the agent explicitly calls a read tool or the user includes them.

## 10. Test requirements

- Session store round trip with mixed item types.
- Instruction composition with and without Mayaagenticway.
- Skill index parsing and path confinement.
- Tool guard behavior for traversal, symlink escape, binary files, and large files.
- Streaming mapping through a mock SSE server.
- Approval flow accepts and denies writes.
- Abort leaves the session in a consistent state.
