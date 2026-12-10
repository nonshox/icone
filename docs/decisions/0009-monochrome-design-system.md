# 0009 — Monochrome token design system on Base UI primitives

Status: superseded by 0022

## Context

The product needs a consistent, quiet, professional look across customer,
professional and admin surfaces, with light and dark themes and no brand-color
noise.

## Decision

Use Tailwind CSS v4 tokens defined in `app/globals.css` (neutral OKLCH palette,
one radius scale, glass utilities, typography utilities). The palette is
monochrome: black/white with neutral grays; `brand` maps to the foreground.
Shadows are globally disabled. UI primitives live in `components/ui` as
shadcn-style wrappers over Base UI (`@base-ui/react`), with lucide icons, sonner
toasts and CVA variants. Shared states (`EmptyState`, `ErrorState`, `LoadingRows`)
and `PageMain` are the only containers.

## Consequences

- Every surface looks related and dark mode is a token swap.
- Feature code must reuse `components/ui`, not fork its own button/card.
- Base UI's API differs from Radix; shadcn snippets may need adaptation.
- The global `box-shadow: none` rule can surprise new components that rely on
  shadows for hierarchy.
