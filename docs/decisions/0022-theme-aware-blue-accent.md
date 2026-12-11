# 0022 — Theme-aware blue accent with neutral surfaces

Status: accepted; supersedes 0009

## Context

The monochrome system in ADR 0009 made it difficult to distinguish primary
actions and selected states. At the same time, mapping all brand-colored text
and icons to blue made the interface overly blue and weakened the hierarchy.

## Decision

Keep backgrounds, cards, borders, general foreground text and the `brand` text
tokens neutral and theme-aware. Use the existing `primary` tokens for primary
actions, selected navigation and controls, and focus indicators. Maintain white
light-mode surfaces, current dark-mode behavior, subtle borders and the
no-shadow rule. Use glass utilities selectively for transient overlays where
transparency helps preserve context.

Light mode uses `#FFFFFF` main surfaces, `#111111` theme-aware foreground text,
`#2563EB` for primary emphasis, `#E5E7EB` borders and `#F8FAFC` for secondary
surfaces. Accent and muted surfaces stay neutral. Use blue sparingly for primary
actions, selected states and focus; headings and decorative icons remain neutral.

## Consequences

- The neutral palette carries most page content; blue highlights interactive
  priority without recoloring general links and icons.
- Components should use shared theme tokens instead of hardcoded per-theme
  colors.
- Surface hierarchy comes from spacing and subtle borders rather than shadows.
- The shared Base UI primitives remain the source for buttons, cards, dialogs,
  menus and other common controls.
