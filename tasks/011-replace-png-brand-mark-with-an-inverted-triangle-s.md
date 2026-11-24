---
id: "011"
title: "Replace PNG Brand Mark With an Inverted Triangle SVG"
type: "ui"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [UI] Replace PNG Brand Mark With an Inverted Triangle SVG

## Description
Replace the PNG lotus mark with an inline SVG inverted triangle on an adaptive black or white tile, and refresh the application icon from the same vector source.

## Acceptance Criteria
- [x] Inline `Logo` SVG renders the inverted triangle on a rounded tile
- [x] Tile and triangle invert between light and dark themes
- [x] Title bar and welcome surface use the SVG logo
- [x] `lotus.png` removed from the renderer
- [x] Canonical `build/icon.svg` added and PNG package sizes regenerated from the triangle design
- [x] Interface PRD updated
- [x] End to end suite passes and screenshots regenerated
- [x] Debian package rebuilt, installed, and installed icon hash verified

## Context / Notes
- Linux icon themes and electron-builder require raster fallbacks, so the `.deb` ships PNG sizes generated from the same vector design
- In-app branding is SVG only; no PNG is loaded by the renderer
