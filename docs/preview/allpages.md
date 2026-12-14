# Mayacode Visual Catalogue

All screenshots are captured at 1536 x 928 from the real Electron window during the Playwright end to end suite. The provider is a local mock server, so no credentials appear in any frame.

## 01. Welcome, light theme

![Welcome light](./screenshots/01-welcome-light.png)

First launch with no project. The open project action, keyboard hint, and missing key notice are visible.

## 02. Welcome, dark theme

![Welcome dark](./screenshots/02-welcome-dark.png)

The same surface after switching to the dark monochrome palette.

## 03. Chat, light theme

![Chat light](./screenshots/03-chat-light.png)

Workspace with the project explorer, a restored session, streamed assistant output, and the composer with model selection.

## 04. Chat, dark theme

![Chat dark](./screenshots/04-chat-dark.png)

The chat surface in dark theme.

## 05. Split viewer, light theme

![Viewer light](./screenshots/05-viewer-light.png)

A README opened in the read only Monaco viewer. Chat moves to the right rail and keeps its state.

## 06. Split viewer, dark theme

![Viewer dark](./screenshots/06-viewer-dark.png)

The split layout in dark theme with matching editor colors.

## 07. Provider settings

![Provider settings](./screenshots/07-providers-settings.png)

Provider registry with the three presets and a custom OpenAI compatible endpoint.

## 08. Write approval

![Approval dialog](./screenshots/08-approval-dialog.png)

Agent initiated file write waits for explicit approval with an expanded diff. Added lines are translucent green, removed lines are translucent red. Denying leaves the project untouched.

## 09. Restored session

![Restored session](./screenshots/09-restored-session.png)

The same session after restarting the application. Messages, expanded write diffs, token counters, provider, and model are restored from SQLite.

## 10. Appearance settings

![Appearance settings](./screenshots/10-appearance-settings.png)

Theme selection with System, Light, and Dark options and live swatches.

## 11. Clipboard image paste

![Image paste](./screenshots/11-image-paste.png)

A pasted image is sent as multimodal input, rendered in the user bubble, and restored with the session after a restart.

## 12. Context usage near the limit

![Context usage](./screenshots/12-context-usage.png)

The bar above the composer shows 120k of a 128k window at 94 percent and turns red near the limit.

## 13. Context compaction

![Context compaction](./screenshots/13-context-compaction.png)

Automatic compaction summarizes six messages, resets usage, and keeps the run going with a structured handoff card.

## 14. Automatic reconnect

![Automatic reconnect](./screenshots/14-interrupted-partial.png)

A transient provider drop keeps the partial answer visible and shows a reconnect card with the attempt, countdown, the 60 minute window, and a Stop action. The run resumes automatically when the provider returns.

## 15. Command approval

![Command approval](./screenshots/15-terminal-approval.png)

A terminal command waits for explicit approval and shows the exact command, working directory, and timeout.

## 16. Terminal output

![Terminal output](./screenshots/16-terminal-output.png)

The command result card keeps output collapsed by default and expands on demand. Output streams into the card while the command runs.

## 17. Page preview

![Page preview](./screenshots/17-preview-capture.png)

A local page is rendered in a hidden Electron window. The screenshot appears in the tool card with DOM text and console warnings available to the agent.

## 18. Safety settings

![Safety settings](./screenshots/18-safety-settings.png)

Trusted read-only command prefixes reduce approval friction. Writes, patches, commits, shell operators, and absolute paths stay guarded.

## 19. Platform skills signed out

![Platform skills signed out](./screenshots/19-platform-skills-signed-out.png)

The Skills surface explains that premium skills require a Google account, exposes the platform origin, and keeps the free Mayaagenticway bundle visible.

## 20. Platform skills signed in

![Platform skills signed in](./screenshots/20-platform-skills-signed-in.png)

A signed in account sees the complete premium catalog, including a locked flagship skill with its price. Owned skills expose install, update, and access window actions.

## 21. Premium skill installed

![Premium skill installed](./screenshots/21-platform-skills-installed.png)

The signed bundle is verified and extracted into the App Data premium directory. The card shows the installed version and expiry.

## 22. Premium access revoked

![Premium access revoked](./screenshots/22-platform-skills-revoked.png)

After platform sync reports no active entitlement, the skill directory is removed, the card returns to the trial path, and the agent index drops the skill.


## 23. Staged document attachment

![Staged document attachment](./screenshots/23-docx-attachment.png)

A DOCX is staged in the private temp area and shown as a chip in the composer. The agent can list it and copy it into the project with `save_attachment` after approval.

## 24. PDF viewer

![PDF viewer](./screenshots/24-pdf-viewer.png)

PDF pages render locally with page navigation and zoom. The file stays in the project and is never uploaded.

## 25. DOCX viewer

![DOCX viewer](./screenshots/25-docx-viewer.png)

DOCX headings, paragraphs, and tables render in the center pane with the original page width.

## 26. PPTX viewer

![PPTX viewer](./screenshots/26-pptx-viewer.png)

Slides are parsed locally with text, shape order, and embedded images. Complex charts and transitions are omitted by design.

## 27. Spreadsheet viewer

![Spreadsheet viewer](./screenshots/27-spreadsheet-viewer.png)

XLSX, XLS, CSV, and TSV files open as a sheet table with row and column counts.

## 28. Image viewer

![Image viewer](./screenshots/28-image-viewer.png)

PNG, JPEG, WebP, GIF, AVIF, and BMP images render locally with object contain scaling.

## 29. Audio viewer

![Audio viewer](./screenshots/29-audio-viewer.png)

Local audio plays through the native controls with metadata preloading. Video uses the same local blob path.

## 30. Paid viewer gate

![Paid viewer gate](./screenshots/30-viewer-paywall.png)

A locked non-code file shows the workspace price, trial state, wallet kitten, and a direct path to the Skills page. Code and text stay free.


## 31. Skill reading indicator

![Skill reading indicator](./screenshots/31-skill-reading.png)

When the agent loads a skill, the chat shows `reading skill mock-skill` with a book icon. The skill body is not rendered, stored as display text, or expandable. Failed loads still show their error.


## 32. Always allow settings

![Always allow settings](./screenshots/32-always-allow-settings.png)

Settings > Safety has one master switch for every action plus granular toggles for file changes and terminal commands. Toggles save immediately with no extra click. File changes still use the project path guard. Commands show an explicit warning because shell operators are allowed.

## 33. Always allow chat

![Always allow chat](./screenshots/33-always-allow-chat.png)

After enabling Always Allow, the agent writes and runs commands without an approval dialog. The action and result remain visible in chat, and Ask every time restores prompts.


## 34. Markdown code block rendering

![Markdown code block rendering](./screenshots/34-markdown-code-block.png)

Fenced blocks without a language render as real code blocks with preserved line breaks, tree characters, a language label, and a copy action. Inline code stays compact.


## 35. Markdown result view

![Markdown result view](./screenshots/35-markdown-viewer.png)

Markdown files open in Monaco with a View result button. The rendered view uses the same Markdown renderer as chat and supports tables, code blocks, lists, links, and image fallbacks.

## 36. Plan block

![Plan block](./screenshots/36-plan-block.png)

Multi-step work shows an inline plan card inside the AI response, directly after the user message that started the run. Completed steps use checks, the active step spins, pending steps stay as empty circles, and the progress bar tracks completion. Tool actions are nested as a tree and expanded by default. The plan header stays pinned while the activity scrolls. Plan updates rewrite the same card.

## 37. Interrupted stop

![Interrupted stop](./screenshots/37-interrupted-stop.png)

Stopping a run keeps the partial answer and finished tool work. A timestamped `Interrupted at` divider marks where the run stopped, and the marker survives a session reload.

## 38. Ordered timeline

![Ordered timeline](./screenshots/38-ordered-timeline.png)

Assistant text and tool activity render in timestamp order. Text before a tool call stays above the row, and text after the result appears below it.

## 39. Stop during reconnect

![Stop during reconnect](./screenshots/39-reconnect-stop.png)

Stopping during the reconnect wait keeps the latest partial answer and adds a timestamped interruption marker. The failed attempt is not discarded silently.

## 40. Plan activity collapsed

![Plan activity collapsed](./screenshots/40-plan-activity-collapsed.png)

Collapsing Activity returns the compact plan card. The nested micro actions are hidden until they are needed again.

## 41. Sticky plan header

![Sticky plan header](./screenshots/41-plan-sticky-header.png)

While the activity is expanded, the plan header, steps, and Activity control stay pinned at the top of the chat scroll area. The tree of micro actions scrolls underneath in a framed panel. Branch guide lines align to each row, and diffs, output, and previews sit in inset bordered blocks. When the card ends, the next plan header takes over.
