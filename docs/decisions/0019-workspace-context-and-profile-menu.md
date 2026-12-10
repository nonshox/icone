# 0019 — Route-selected workspace context and one profile menu

Status: accepted (workspace URL selection superseded by [0020](./0020-stable-workspace-urls-and-context.md))

## Context

The audit found one authenticated identity serving three contexts (customer, barber workspace, admin), but the UI collapsed the account to a single role: `/start` and the mobile tabs picked one, the header had no profile menu, settings and logout were duplicated, and professional routes were split across `/workspace`, `/barber-account`, `/portfolio` and `/settings`. A6 established `users` as the identity and `barbers` documents as workspaces, but screens still acted on a single primary workspace.

## Decision

- **Identity stays singular.** No second login or account is created for another context.
- **The route selects the workspace.** `/workspace/[slug]` is the canonical workspace namespace. `proxy.ts` mirrors the route key into an `x-icone-workspace` request header (same render) and an `icone_workspace` cookie (later requests and browser API calls).
- **The cookie is a preference, never authorization.** `getActor()` validates the key against the authenticated account's own `barbersForUser()` result and ignores unknown or suspended keys. `onBarber()` only accepts non-suspended workspaces from `actor.workspaces`.
- **One catch-all page owns all workspace tabs** (`overview`, `appointments`, `schedule`, `services`, `customers`, `profile`, `portfolio`, `settings`) behind one authorization check.
- **One profile menu** in the header contains personal links, every owned workspace, an admin entry only when `/api/me` returns the server-derived `admin` capability, account settings, language and the single logout action.
- **The main menu sheet is public navigation only.** Role-specific link clusters are removed.
- **Mobile tabs follow the route context** (`navMode`), not the account's role.
- **Legacy routes redirect**: `/barber-account*`, `/portfolio`, `/settings`, and bare `/workspace`.

## Consequences

- Switching contexts changes a URL/preference; the Appwrite session is untouched.
- APIs that resolve `actor.barber` now act on the route-selected workspace, so existing professional routes work per workspace without changing every endpoint.
- The production database currently has one workspace and a unique `barbers.user` index. The UI supports many, but multiple workspaces and true unlink remain blocked until the documented index migration runs.
- A suspended workspace is visible in the menu but renders a locked page and is never selected for API writes.
- The workspace-specific APIs still accept an explicit `barber` parameter where they already did; `onBarber` remains the check.
- Workspace Reviews, admin Applications and admin Reviews pages do not exist. They were not invented; they are reported as missing.
- A future `workspace_members` table would extend ownership to staff without changing the route-selection rule.

## Amendment (Phase 6 navigation redesign)

The profile menu was restructured into: context switcher (only when more than one authorized context exists), one Account entry, inline `UZ | RU | EN`, Light/Dark/System theme, and one logout. The main navigation is now context-based on desktop and mobile from `lib/navigation-context.ts`; marketing links remain in the general menu; the notification bell opens a popover backed by the existing notifications API instead of navigating. The theme control left the navbar for the profile menu. Contexts are derived from `/api/me` workspaces and capabilities, never from the current path or a client role; the path only selects which authorized context is displayed.
