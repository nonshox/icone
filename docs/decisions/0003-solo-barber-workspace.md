# 0003 — Solo-barber workspace, not a multi-tenant shop

Status: accepted

## Context

Earlier versions modeled barbershops with teams, branches, memberships,
invites and shared catalogues. The product direction became a marketplace of
independent solo barbers.

## Decision

One person is one account and at most one professional workspace. A `barbers`
document represents the solo professional, keyed by the owning auth user id
(`barbers.$id == users.$id`). Capabilities are checked against that one scope
(`Scope = { barber }`). Business, branch, membership and invite types still
exist in `lib/domain/types.ts`, but the active product no longer creates them.

## Consequences

- Simple authorization: a barber acts only on their own chair; an admin can act
  anywhere.
- The customer and the professional are the same account, so role is a
  preference for where to land, not a separate persona.
- Legacy team/branch fields and dead stubs remain in the code and must be
  recognized as compatibility, not active features.
- A future return to multi-tenant shops would be a large change: many routes
  assume the one-chair identity.
