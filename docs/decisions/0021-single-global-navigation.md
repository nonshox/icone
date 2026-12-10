# 0021 — One global navigation per context, independent workspace pages

Status: accepted

## Context

The global navbar showed the active context's destinations, but the workspace page rendered a second tab row with the same links, and the admin pages rendered a third admin pill row. The workspace was a catch-all switch, not independent pages. The profile menu also mixed context switching, account links and language; the theme had a separate System mode; and the Uzbek UI used "Hisob" for account.

## Decision

- There is exactly **one navigation UI per context**: the global navbar on desktop and the bottom bar plus a **More** sheet on mobile. Context pages do not render their own navigation row.
- Workspace destinations are independent routes: `/workspace`, `/workspace/appointments`, `/workspace/schedule`, `/workspace/services`, `/workspace/customers`, `/workspace/portfolio`, `/workspace/settings`. There is no `/workspace/profile`; profile editing moved into Settings.
- Admin uses the same global navigation (`/admin`, users, barbers, schedule, appointments, support, settings); the in-page admin pill row was removed.
- The profile switcher is a **single horizontal row** of account contexts (`Mijoz | Sartarosh | Admin`). Selecting one calls `/api/context/select` and updates the interface in place; it does not navigate. The cookie is a preference and is validated server-side.
- In Barber context with multiple workspaces, a compact workspace row appears; selecting one calls `/api/workspace/select` and refreshes the current page without changing the URL.
- The profile menu contains the switcher (only with more than one authorized context), one Account entry, language (`UZ | RU | EN`), one light/dark theme icon toggle, and logout in the same footer row. System theme was removed.
- Uzbek account terminology is native: "Akkaunt" / "Akkauntlar", not "Hisob" / "Kontekst".
- Portfolio is a primary workspace destination. Workspace desktop and mobile navigation show Overview, Services and Portfolio; the agenda provides History and Schedule quick links, and the profile dropdown lists Customers below Settings. Admin mobile keeps Barbers visible and puts users/schedule/support/settings in More.

## Consequences

- Every destination is a real page with its own route. The global navbar stays primary; task-specific shortcuts are limited to the agenda and profile dropdown.
- The context switcher changes the visible interface immediately while the saved preference is validated by the server on the next request.
- Mobile navigation stays short; workspace History and Schedule are agenda actions, while Customers and Settings are in the profile dropdown.
- The old `/workspace/<slug>/...` and `/barber-account?...` URLs redirect to the stable pages; `/workspace/profile` is retired (404), and the legacy profile tab maps to `/workspace/settings`.
- Follow-up: the obsolete `/barber-account*` redirect pages were removed after workspace navigation was consolidated. Use `/workspace/...`; old `/barber-account*` URLs now return 404.
- Admin pages no longer carry a second nav row, so the global admin nav must list every real admin destination.
- No database schema or authorization rule changed; the preference cookies remain non-authoritative.
