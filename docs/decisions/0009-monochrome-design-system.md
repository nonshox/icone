# 0009 — Token design system on Base UI primitives

Status: accepted

## Context

The product needs a consistent, quiet, professional look across customer,
professional and admin surfaces, with light and dark themes and a restrained
brand accent.

## Decision

Use Tailwind CSS v4 tokens defined in `app/globals.css` (neutral OKLCH surfaces,
blue primary accent, one radius scale, selective glass utilities and typography
utilities). Neutral text and surfaces remain theme-aware; primary actions,
selected states and emphasis use theme-aware blue tokens. Surfaces use subtle
borders and spacing instead of shadows. UI primitives live in `components/ui` as
shadcn-style wrappers over Base UI (`@base-ui/react`), with lucide icons, sonner
toasts and CVA variants. Shared states (`EmptyState`, `ErrorState`, `LoadingRows`)
and `PageMain` are the only containers.

## Consequences

- Every surface looks related; dark mode swaps theme tokens while retaining the
  same blue accent role.
- Feature code must reuse `components/ui`, not fork its own button/card.
- Base UI's API differs from Radix; shadcn snippets may need adaptation.
- Focus indicators use outlines so they stay visible with shadows disabled.
