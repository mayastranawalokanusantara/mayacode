# PRD 004: Interface Design and Layout Behavior

- Product: Mayacode
- Status: Approved for implementation
- Version: 1.0
- Last updated: 2026-11-24

## 1. Design direction

Mayacode uses a monochrome design system. The interface is quiet, dense, and reading first. Color is reserved for semantic states: failure, approval, and connection status. Everything else is ink, paper, and layered graphite.

The reference quality bar is Linear, Raycast, and Figma: precise spacing, crisp one pixel borders, restrained motion, and no decorative gradients.

Constraints:

- No emojis.
- No em dash characters in UI copy.
- No neon accents, glassmorphism, or floating cards that waste space.
- Icons use Lucide with a 16 pixel stroke grid.
- All interactive elements have hover, focus visible, active, and disabled states.

## 2. Design tokens

### 2.1 Light theme

| Token | Value | Use |
| --- | --- | --- |
| `--canvas` | `#fafafa` | Window background |
| `--surface` | `#ffffff` | Panels, sidebar, composer |
| `--surface-muted` | `#f4f4f5` | Hover, chips, code background |
| `--surface-sunken` | `#efeff1` | Pressed states |
| `--border` | `#e4e4e7` | Hairline borders |
| `--border-strong` | `#d4d4d8` | Focused borders |
| `--text` | `#111113` | Primary text |
| `--text-muted` | `#6b6b74` | Secondary text |
| `--text-faint` | `#9a9aa3` | Metadata |
| `--inverse` | `#111113` | Primary button background |
| `--inverse-text` | `#fafafa` | Primary button label |
| `--danger` | `#b42318` | Errors |
| `--success` | `#3f6212` | Connected state |
| `--focus` | `#111113` at 24 percent | Focus ring |

### 2.2 Dark theme

| Token | Value | Use |
| --- | --- | --- |
| `--canvas` | `#050505` | Window background |
| `--surface` | `#0b0b0c` | Panels |
| `--surface-muted` | `#141416` | Hover, chips |
| `--surface-sunken` | `#1b1b1e` | Pressed states |
| `--border` | `#232326` | Hairline borders |
| `--border-strong` | `#34343a` | Focused borders |
| `--text` | `#d6d6d9` | Primary text |
| `--text-muted` | `#8d8d95` | Secondary text |
| `--text-faint` | `#66666e` | Metadata |
| `--inverse` | `#d6d6d9` | Primary button background |
| `--inverse-text` | `#0a0a0a` | Primary button label |
| `--danger` | `#f97066` | Errors |
| `--success` | `#a3c47a` | Connected state |
| `--focus` | `#d6d6d9` at 20 percent | Focus ring |

Dark theme must not use pure white for text. Light theme must not use pure black for text.

### 2.3 Typography

- UI: `Geist Variable`, fallback `Inter`, `Segoe UI`, system sans.
- Code: `Geist Mono Variable`, fallback `JetBrains Mono`, `SF Mono`, monospace.
- Display sizes: 28 px welcome title, 20 px section title.
- Body: 13.5 px with 1.65 line height in chat, 13 px UI labels.
- Metadata: 11.5 px uppercase tracking 0.08em.
- Chat code blocks: 12.5 px with 1.6 line height.
- Maximum chat measure: 720 px.

### 2.4 Spacing and shape

- Base scale: 4, 8, 12, 16, 20, 24, 32, 40, 56.
- Radii: 6 px controls, 10 px cards, 14 px modals, 999 px pills.
- Borders: exactly 1 px on panels and separators.
- Shadows: only the settings modal uses `0 24px 80px rgba(0,0,0,0.35)`. No card shadows.

## 3. Window chrome

- Frameless window with a 44 px title bar.
- Left: inverted triangle mark on an adaptive tile rendered as inline SVG, and the word Mayacode in 12.5 px medium.
- Center: project name in muted text when a project is open.
- Right: theme toggle, settings button, minimize, maximize, close.
- Window controls are 40 px wide and show a subtle surface on hover. Close hover uses the danger color.
- The title bar is draggable except for buttons.
- On Linux the close button sits on the right. The layout works unchanged on Windows.

## 4. Layout states

```text
State A: project open, no file selected

+------------------------------------------------------------------+
| title bar                                                        |
+----------+-------------------------------------------------------+
| explorer |                    chat column                        |
|          |                (max 720 px centered)                  |
| sessions |                                                       |
|          |                                                       |
|          |                composer at bottom                     |
+----------+-------------------------------------------------------+

State B: file selected

+------------------------------------------------------------------+
| title bar                                                        |
+----------+---------------------------+---------------------------+
| explorer |   read only Monaco viewer |       chat rail           |
|          |                           |      (440 px fixed)       |
| sessions |                           |                           |
|          |                           |       composer            |
+----------+---------------------------+---------------------------+
```

Rules:

- The explorer is 264 px wide in both states.
- The chat rail in State B is 440 px wide with a 1 px left border.
- The viewer receives the remaining width and a 1 px right border.
- Transition duration is 180 ms with `cubic-bezier(0.22, 1, 0.36, 1)`. Only width and opacity animate, never layout jumps.
- Chat scroll position is preserved across state changes.
- The composer keeps focus after a state change.
- Below 1100 px window width, the right rail becomes 400 px. Below 900 px, the viewer hides the chat rail behind a toggle. The desktop minimum window size is 960 by 640.

## 5. Welcome surface

Shown when no project is open or when the user chooses to switch.

- Centered column, 560 px max.
- Inverted triangle mark at 40 px on an adaptive black or white tile.
- Title: `Open a project to begin`.
- Supporting text: one sentence about local projects and BYOK.
- Primary button: `Open project` with a folder icon.
- Secondary text link: `Recent projects` list of up to five entries with path and last opened time.
- Footer: version and a link to the repository.
- If no provider is configured, a muted inline notice links to provider settings.

## 6. Sidebar

### 6.1 Structure

- Header: project switcher. Shows project name and a chevron. Opens a popover with the recent projects and an `Open another project` action.
- Explorer section: collapsible tree. Section label `Explorer` with a refresh action. Refreshes re-list the root and expanded directories without collapsing them, and agent project file mutations schedule a debounced refresh two seconds after the mutation completes.
- Sessions section: label `Chats` with a new chat action. List ordered by `updated_at` descending.
- Footer: Mayaagenticway status row. Shows `Rules active`, `Rules not installed`, or `Rules unreadable` with a settings link.

### 6.2 File tree rows

- Height 26 px, 8 px horizontal padding, 6 px radius.
- Directory rows show a chevron, folder icon, and name. Clicking toggles expansion.
- File rows show a file icon and name. The selected row uses `--surface-muted` and `--text`.
- Hover reveals no extra controls. Right click is not required in the first release.
- Icons are muted. Selected row icon uses the primary text color.
- Indentation is 12 px per depth with a maximum rendered depth of 12.

### 6.3 Session rows

- Height 34 px, title truncated with ellipsis, timestamp in metadata.
- Active session uses `--surface-muted` with a 2 px left indicator.
- Hover reveals rename and delete actions.
- Deleting asks for confirmation in a dialog.

## 7. Chat surface

### 7.1 Header

- Left: session title, editable inline on double click.
- Right: provider and model picker as a single compact control with a chevron.
- The picker opens a popover grouped by provider, with a search field and manual model entry.
- When a file is open, the chat rail is resizable from 440 px up to half the app window. The divider uses an 8 px hit target, a 1 px line, and a grip that appears on hover or focus. Pointer drag, ArrowLeft and ArrowRight (24 px, Shift 64 px), Home, End, and double click reset control the width. The width persists in local storage and clamps when the window shrinks.

### 7.2 Messages

- User messages: right aligned, max 80 percent width, `--surface-muted` background, 10 px radius, 12 px padding.
- Assistant messages: full width, no bubble. Markdown typography with 13.5 px body.
- Metadata row per message: role label and relative time in 11 px muted, visible on hover for assistant messages.
- Code blocks: `--surface-muted` background, 1 px border, 8 px radius, language label, copy action.
- Inline code: `--surface-muted`, 4 px radius, monospace.
- Tables in Markdown use hairline borders and no zebra striping.
- Plan card: rendered inside the message timeline at the start of the AI response, directly after the user message that started the run. It has a plan icon, label, completed count, active step, collapsible chevron, 3 px progress bar, and steps with completed checks, an active spinner, or a pending circle. The explanation starts at the progress bar edge, spans the full card content width, and is never indented like a checklist row. A stopped run shows a paused dot instead of a spinner. Plan updates rewrite the same card, and older runs keep their own historical cards.
- Plan activity: tool actions for a planned run are nested inside the plan card, not left in the main conversation. A footer row shows `Activity`, the action count, and Show or Hide. The nested list is expanded by default, sits in an inset bordered panel, uses terminal style tree guide lines aligned to 32 pixel row headers, and scrolls with the page. Tool rows have hover backgrounds, and diffs, output, and previews use inset bordered blocks instead of touching the panel edges. Assistant narration produced during the planned run is nested in the same activity list in message order, between the tool actions it belongs to. Only the final assistant message after the last tool remains outside the plan card. While it is expanded, the plan header, steps, and Activity footer stick to the top of the chat scroll area. When the card ends, the next plan header takes over. Collapsing removes stickiness and returns the compact card. Runs without a plan keep tool rows visible in the conversation.
- Assistant text and tool rows render in chronological order. Consecutive tool calls group into one activity card. Assistant text between tool calls breaks the group.
- A stopped run keeps its partial text and finished tool rows, then shows a centered `Interrupted at <time>` divider with hairlines.
- A retryable connection drop shows a compact reconnect card under the partial text: slow spinner, `Connection lost`, countdown, attempt number, the 60 minute window, and a Stop action. The card disappears when the next attempt produces text or tool activity.
- Tool rows: 32 px high, icon, human label, target in muted, spinner while running, check or cross on completion. Other tool output expands on click and stays collapsed by default.
- Write tools show a `diff` badge and an always expanded unified diff. Added lines use a translucent green background and green text. Removed lines use a translucent red background and red text. Hunk headers stay muted.
- Terminal tool rows use a terminal icon, show the command as the target, and keep output collapsed until clicked. Output streams into the row while the command runs.
- Command approvals show the exact command, working directory, timeout, and a warning that it runs with the user's permissions.
- Preview tool rows show the captured page screenshot expanded, with body text and console warnings available in the output detail.
- Safety settings list trusted command prefixes and explain that operators and absolute paths bypass auto-approval.
- Approval dialogs show the same expanded diff before the user approves or denies.
- Reasoning output is collapsed by default under a `Reasoning` disclosure. Streaming reasoning shows a subtle pulsing label.

### 7.3 Empty state

- Centered within the chat column.
- Lotus mark at 28 px.
- Title: `Ask about this project`.
- Three suggestion chips derived from the project name: `Summarize the repository`, `Find the entry point`, `Explain the structure`.
- Chips insert text into the composer, they do not auto send.

### 7.4 Composer

- Anchored to the bottom of the chat column with no top border and no panel background, so it blends into the chat canvas.
- A transparent gradient fades the message list above the composer. The input keeps a single hairline border for affordance.
- A context bar above the input shows used tokens, the model window, a percentage, and a Compact action. The fill turns red at 80 percent.
- While compaction runs, the bar shows `Compacting context` with a subtle pulse.
- Textarea grows from 2 to 8 rows, then scrolls.
- Pasting an image attaches a thumbnail above the textarea. A message supports up to 4 images of 5 MB each.
- Attached images can be removed before sending. Sent images render in the user bubble above the text.
- Bottom row: model control on the left, send or stop button on the right.
- Send button is a 30 px square with an arrow icon. Disabled when input is empty or a run is active.
- Stop button uses a square icon and the danger color on hover.
- Enter sends. Shift plus Enter inserts a newline. Escape cancels an active run after confirmation by holding Escape for 600 ms.
- Draft text is preserved per session.
- Character counter appears after 4,000 characters.

## 8. Viewer

- Header 44 px: file icon, relative path in monospace, language pill, line count, close button.
- Monaco uses `vs` for light and `vs-dark` overridden to monochrome surfaces. Minimap disabled, line numbers on, word wrap off, read only, folding on, glyph margin off.
- Font size 12.5 px, line height 20 px, font family Geist Mono.
- The viewer background must match `--surface`.
- Opening a file scrolls to the top and sets the language from the extension.
- Closing the viewer clears the selection and returns chat to the center.
- If the file cannot be read, the viewer shows an inline error panel with the file path and reason.

## 9. Settings

- Modal 760 px wide, 600 px max height, centered, with a dim backdrop.
- Left navigation: `Providers`, `Search`, `Appearance`, `Safety`, `Rules`, `About`.
- Providers page:
  - List of provider cards with name, base URL, key state, default badge, test action, edit and delete.
  - `Add provider` button opens a form with name, base URL, API key, and optional headers.
  - Presets appear as quick add chips.
  - Test result renders inline with success or failure color.
- Search page:
  - Shows the seeded TinyFish default base URL, the 30 searches per minute free tier note, editable search API base URL, and encrypted search API key field with masked stored state.
  - Provides `Use TinyFish default`, `Save search settings`, and `Test search` actions, plus inline connection result feedback.
  - Labels search settings clearly as the TinyFish-compatible Search API configuration used by the `search_web` agent tool.
- Appearance page: theme segmented control with `System`, `Light`, `Dark` and a live preview swatch.
- Rules page: Mayaagenticway status, resolved path, rule size, skill count, reload action, and installation instructions.
- About page: version, Electron version, license, repository link.
- The modal traps focus, closes on Escape, and restores focus on close.

## 10. Dialogs and feedback

- Confirmation dialog: 420 px wide, title, one sentence, cancel and destructive action.
- Toasts: bottom right, 320 px max, 4 second lifetime, one action maximum. Errors persist until dismissed.
- Loading uses skeleton rows, not spinners, for list surfaces. Spinners are reserved for tool activity and connection tests.

## 11. Accessibility

- Minimum contrast ratio 4.5:1 for body text in both themes.
- All icon buttons have `aria-label`.
- Focus ring is 2 px with a 2 px offset and is never removed.
- The explorer supports arrow keys, Home, End, Enter, and Space.
- The composer supports screen reader announcements for streaming completion.
- Reduced motion preference disables layout transitions and animations.
- Spinners rotate over 4 seconds with centered transform origin. The streaming caret pulses over 5.2 seconds.
- Theme changes use `document.startViewTransition` for one 220 ms whole-page crossfade. The theme attribute and React theme state update inside the transition callback, the preference is persisted after the crossfade, and a `data-theme-transition` marker is present while it runs. Startup applies the saved theme without a transition, reduced motion skips the crossfade, and a newer theme change safely supersedes the active transition.
- Dialogs use `role="dialog"`, `aria-modal="true"`, and a labelled title.

## 12. Visual evidence matrix

Every release captures the following at 1440 by 900 device pixels:

1. Welcome, light theme, no project.
2. Welcome, dark theme.
3. Workspace chat, light theme.
4. Workspace chat, dark theme.
5. Split viewer with a source file, light theme.
6. Split viewer, dark theme.
7. Provider settings with three presets.
8. Add provider form validation state.
9. Session list with multiple sessions.
10. Agent approval dialog.
11. Clipboard image paste.
12. Context usage near the window limit.
13. Context compaction card after an automatic summary.

Screenshots live under `docs/preview/screenshots` with chronological names and are attached to the release notes.
