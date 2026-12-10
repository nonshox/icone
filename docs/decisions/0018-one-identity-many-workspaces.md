# 0018 — One identity, many workspaces: `users` is the account, `barbers` is the workspace

Status: accepted

## Context

The product conflated three things: the authenticated identity, the barber profile and the chair. `barbers.$id` was usually the auth user id, `barbers.user` was also written, but `toBarber()` ignored it and always returned `$id`. Admin "link chair" rewrote `barbers.user` while the document id stayed the same, so `getActor()` (which looked up by id) could not find the chair, the old id kept resolving it, and unlinking was rejected by a strict schema. Nobody could say who owned a workspace after a transfer.

The product direction is one authenticated identity with several authorized contexts: customer, one or more barber workspaces, and admin. That does not require merging the customer and barber records.

## Decision

- The `users` collection, keyed by the Appwrite auth user id, is the canonical identity.
- A `barbers` document is a **workspace/profile**, not an identity. Its `$id` is the workspace id; legacy workspaces usually use the owner's user id.
- `barbers.user` is the ownership link:
  - missing/null attribute = legacy workspace, implicitly owned by `$id`;
  - explicit empty string = unlinked;
  - otherwise = owning account id.
- A user may own **0..N** workspaces. No uniqueness is enforced on `barbers.user`. `barbersForUser()` resolves all of them (explicit links plus the legacy primary), and `barberForUser()` returns a deterministic primary for today's single-workspace UI.
- `Actor` carries both the primary `barber` and all `workspaces`; `onBarber()`/`readableBarbers()` use the full set.
- Bookings, reviews, portfolio and CRM rows reference the **workspace document id**. Relinking or unlinking never moves or deletes them.
- Linking is admin-only. Transferring a workspace that already has an owner requires an explicit `reassign` confirmation. Unlinking is refused while upcoming holding bookings exist and never deletes the workspace or its history.
- A suspended account suspends all of its workspaces.

## Consequences

- Reassigning a workspace no longer breaks professional access, and unlinking no longer silently fails.
- Multi-workspace support exists in the data/actor layer, but there is no workspace switcher yet: screens act on the primary workspace. The navigation project can add a switcher without another data migration.
- `users.role` still exists and admin access is still role-based; moving to capability-based admin access is a navigation/IA decision, not part of A6.
- Legacy rows without a `user` attribute are owned by their id. If the deployed schema gives `user` a default of `""` instead of leaving it unset, those rows would look unlinked; verify production data before relying on the distinction.
- `barberForUser()` is the primary workspace; any code that must consider multiple workspaces has to call `barbersForUser()`.
- The admin UI manages owner links one workspace at a time; it no longer clears other workspaces when linking.

## Amendment (Phase 4)

The deployed unique index on `user` was replaced with a non-unique key index
(`user_key`) on 2026-12-10, after a preflight that found one workspace, one
populated owner, no duplicates and no empty/missing owners. The existing
workspace document id and every booking/service/review/contact/portfolio
reference were left untouched. One account owning several workspaces is now
supported by the database; the profile switcher is ADR 0019.

