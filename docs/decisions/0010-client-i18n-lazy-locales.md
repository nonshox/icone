# 0010 — Client-side i18n with uz bundled and ru/en lazy-loaded

Status: accepted

## Context

The UI is available in Uzbek (default), Russian and English. Most visitors use
one language per session; shipping all three dictionaries to every browser is
wasteful.

## Decision

Translations are plain key/value objects in `lib/i18n/locales`. The browser
bundles only `uz`; `ru` and `en` are dynamic imports loaded when selected
(`lib/i18n/translate.ts`). Locale is a Zustand store persisted in localStorage
and a cookie, applied after hydration. Components call `useT()` or render
`<T k="key" />`. Server code imports the full `dictionaries` map for static
metadata and tests.

## Consequences

- Small initial bundle; a short flash of Uzbek while another locale loads.
- Server-rendered HTML and metadata are always Uzbek; the language attribute is
  updated client-side. There is no locale URL or hreflang.
- Every key must exist in all three files; `tests/i18n.test.ts` enforces parity
  (currently failing for two `meta.brand.*` keys in `ru`).
- Localized SEO / SSR would require a different routing decision later.
