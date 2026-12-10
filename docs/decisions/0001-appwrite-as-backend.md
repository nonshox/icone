# 0001 — Appwrite Cloud is the whole backend

Status: accepted

## Context

The product needs a database, authentication, sessions and image storage. The
team is small and the app is deployed as a single Next.js project.

## Decision

Use Appwrite Cloud (`fra` region) for all persisted state and identity, with a
single Next.js deployment on Vercel. There is no separate backend service,
queue, cache or search index. Server code talks to Appwrite through the Node
SDK: an admin client with a project API key for trusted work, and a
session-scoped client for the current user.

Collection ids are centralized in `lib/appwrite/db.ts`. All document access is
meant to go through `lib/domain/*`; `lib/domain/crud.ts` wraps the SDK and
tolerates both legacy and v2 column names.

## Consequences

- One deployment and one datastore: simple operations, no service mesh.
- Appwrite has no multi-document transactions, so booking integrity must be
  handled in application code (see 0005).
- The admin API key bypasses collection permissions; it must never reach the
  browser.
- Queries are Appwrite queries: no SQL joins, so list screens batch by id
  (`getMany`) or load and group in memory (discovery).
- The production schema and indexes are managed outside this repo; there is no
  schema file to check against (see 0006).
