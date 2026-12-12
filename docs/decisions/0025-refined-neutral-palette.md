# 0025 · Refined neutral palette and typographic scale

Status: accepted (2026-12-12); supersedes the exact color values of 0022

## Context

ADR 0022 established the principles: neutral surfaces, one theme-aware blue
accent, no shadows, Base UI primitives. Its literal values (pure white page,
`#E5E7EB` borders, `#F8FAFC` secondary) produced a flat, low-contrast canvas and
did not define semantic colors. The product also supports Russian, but the Geist
fonts were loaded with the Latin subset only, so Cyrillic fell back to a system
font.

## Decision

Keep 0022's principles and refine the values:

- Warm neutral canvas `#FBFBFA` with white cards, near-black `#111111` text,
  hairline `#E8E8E4` borders and `#F3F3F1` secondary surfaces.
- One blue primary (`#2563EB` light, a lighter blue in dark) for actions,
  selected states and focus.
- Add restrained semantic tokens: `success` (green), `warning` (amber) and
  `info` (blue), alongside the existing destructive red. They describe state,
  never decoration.
- Geist Sans/Mono load Latin **and** Cyrillic subsets. The unused Instrument
  Serif display face was removed.
- Typography utilities are the hierarchy: `page-title`, `editorial-title`,
  `section-title`, `eyebrow`, `meta`, `numeric`.

## Consequences

- Status colors are meaningful (confirmed/pending/cancelled/no-show) instead of
  reusing the primary action color.
- Russian renders in the product font.
- Form-control borders and the translucent focus ring need a contrast review
  (they are below the 3:1 non-text target); text pairs pass AA.
- New colors must be added as tokens, not hardcoded per component.
