# 0026 — Glass chrome and the floating mobile dock

Status: accepted (2026-12-12); refines 0025

## Context

ADR 0025 refined the neutral palette but kept three constraints that made the
interface feel flat: a warm off-white canvas, borders as the only source of
depth, and a bottom tab bar fused to the viewport edge. Photography, the map and
the booking sheet had no visual separation from the page, and the phone shell
read as a website rather than an app.

## Decision

- Light mode uses a cleaner near-white canvas (`#FCFCFB`), white cards and
  `#EAEAE7` hairlines. The primary blue, semantic colors and Geist typography
  stay as defined in 0025.
- Glass is the surface for chrome that floats over scrolling content: the sticky
  header, breadcrumb strip, discovery search bar, mobile dock, profile booking
  bar, sheets, dialogs, menus and photo overlays. Tokens and utilities live in
  `app/globals.css` (`glass`, `glass-panel`, `glass-dock`, `glass-chip`).
- Soft elevation is allowed only on those floating layers (`soft-shadow`,
  `float-shadow`, `lip-shadow`). Content cards remain border-led; a card may use
  `soft-shadow` when it is a hero/feature tile, never stacked with a second
  shadow.
- The phone navigation is a floating, rounded glass dock inset from the edges,
  with a raised primary Book action. Dock tabs are `3.4rem` high; the dock sits
  `0.5rem + safe-area` from the bottom. Page clearance is
  `5.75rem + safe-area`, and the profile booking bar sits at
  `5rem + safe-area` above the dock.
- Removing the global `box-shadow: none` rule also restores Tailwind ring
  utilities, so focus rings on inputs, buttons and map controls work again.

## Consequences

- New overlays must reuse the glass utilities instead of ad-hoc blur values; new
  content surfaces stay opaque white with a hairline border.
- The mobile shell has three fixed layers to keep aligned: header (top), dock
  (bottom) and an optional context bar (profile booking). Any new fixed bar must
  reserve its own clearance and not duplicate navigation.
- Backdrop blur is a paint cost; it is limited to small chrome surfaces, not
  long lists or full-page backgrounds.
