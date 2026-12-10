# 0020 — Stable private workspace URLs and persistent context

Status: accepted

## Context

Private workspace pages were addressed as `/workspace/<slug>/...`. That made every bookmark and internal link depend on a mutable public slug, forced the active workspace to be re-selected from the path, and made it impossible to switch workspaces without changing the URL. Context (customer/barber/admin) was inferred from the account's role or the current page, so a multi-context account lost its place after leaving.

## Decision

- Private workspace routes are stable: `/workspace`, `/workspace/appointments`, `/workspace/schedule`, `/workspace/services`, `/workspace/customers`, `/workspace/profile`, `/workspace/portfolio`, `/workspace/settings`.
- The active workspace is a **saved preference** (`icone_workspace`), resolved server-side and validated against the authenticated account's own workspaces on every request. It is never a URL segment and never authorization.
- The active context is saved in `icone_context` (`customer|barber|admin`). Both cookies are HttpOnly, SameSite=Lax, Secure in production, path `/`, one year.
- The proxy records context for private route prefixes and rewrites legacy `/workspace/<slug>/<tab>` URLs to `/workspace/<tab>?legacy=<slug>`. The workspace page validates ownership, persists the slug through `/api/workspace/select`, and redirects to the same tab.
- `/api/workspace/select` is the only writer of the workspace preference; it validates ownership, rejects suspended workspaces, and is used by the switcher, legacy redirects and stale-preference normalization.
- `/start` restores the saved context. Inside Telegram, reopening at `/` restores Barber/Admin after sign-in; Customer stays on the marketplace home.
- The navbar and mobile tabs render the saved context on public pages; a private route (`/workspace`, `/admin`, customer area) overrides it for that page and updates the saved context.
- Defaults: valid saved context → Barber if a workspace exists → Admin if capable → Customer.
- An invalid, deleted, unlinked or suspended preference falls back to an accessible workspace and is normalized on the next workspace page load. Logout clears both cookies.
- Public profile URLs (`/b/<slug>`) are unchanged.

## Consequences

- Every owned workspace shares one route structure; switching changes data, not URLs.
- The workspace preference survives refresh, a new tab and a return visit, and switching never re-authenticates.
- A stale cookie costs one redirect to normalize; a foreign cookie can only select one of the account's own workspaces.
- Tab names are reserved: a workspace slug equal to `appointments`, `schedule`, `services`, `customers`, `profile`, `portfolio` or `settings` is ambiguous in legacy URLs.
- Admin is still represented by `users.role` plus a server-derived capability list; the context cookie only chooses a view.
- The old `x-icone-workspace` request header is gone; the cookie is the single preference carrier.
