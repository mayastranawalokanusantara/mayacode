Build a complete, production-quality zero-dependency Kanban web app in this empty project. Create exactly these files: index.html, styles.css, app.js, README.md. Do not use any external library, CDN, font, or asset.

Functional requirements:
1. Three columns: Backlog, In Progress, Done. Each column shows its cards and a count.
2. Create a card with a title and optional notes through a form. Validate that the title is not empty.
3. Edit a card. Delete a card with confirmation.
4. Native drag and drop between columns. Also provide accessible move left and move right buttons on every card.
5. Search filters cards across all columns by title and notes.
6. Persist all cards and the selected theme in localStorage. Reloading must restore everything.
7. Light and dark monochrome themes with a toggle. Persist the choice. Respect prefers-color-scheme on first load.
8. Export the board as JSON through a download action and import JSON through a file input with validation and a visible error on invalid files.
9. Responsive layout that works at 360 px width and on desktop.
10. Semantic HTML, labels for every input, aria-live announcements for add, move, delete, and import.
11. Empty state per column when no cards match.
12. A toast area for short confirmations and errors.

Use these exact data-testid attributes so an automated suite can verify the app:
- board
- column-backlog, column-in-progress, column-done
- column-count-backlog, column-count-in-progress, column-count-done
- add-card-open, card-form, card-title, card-notes, card-save, card-cancel
- search
- theme-toggle
- export-json, import-json, import-file
- card (one per card)
- card-title-text, card-notes-text, card-move-left, card-move-right, card-edit, card-delete
- empty-backlog, empty-in-progress, empty-done
- toast

Implement everything now without asking questions. Keep the code clean and complete.
