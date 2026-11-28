# Design system

`app/globals.css` is the single source of truth. Never hardcode a colour,
radius or shadow in a component: use the tokens exposed through Tailwind.

## Visual language

CLEAN, MODERN, MINIMAL, PROFESSIONAL, mostly WHITE.

- Light surfaces are **solid**: `background` is near-white, `card` and
  `popover` are solid white with a 1px `border`. There is no translucency,
  no frosted glass and no large ambient gradient.
- Text is restrained charcoal (`foreground`) with quieter secondary copy
  (`muted-foreground`). One accent only: the existing warm `brand`, used for
  state, links and small punctuation — not for large colour fields.
- `glass` and `glass-soft` are plain surface utilities with a hairline edge.
  They exist for older cards but do not blur. Prefer `bg-card` + `border-border`
  in new product code.
- Dark mode uses the same token names and the same solid-surface structure,
  inverted. Check every screen in both themes and at 390px width.

## Tokens

- Surfaces: `background`, `card`, `popover`, `muted` — all solid.
- Text: `foreground`, `card-foreground`, `muted-foreground`.
- Controls: `primary`, `secondary`, `accent`, `destructive`, `border`, `input`,
  `ring`.
- Brand: `brand`, `brand-foreground`, `brand-strong`, `brand-glow`.
- Charts: `chart-1` … `chart-5`; sidebar tokens mirror the control palette.
- Surface helpers: `--glass-bg`, `--glass-border`, `--glass-shadow`,
  `--surface-sunken` — hairline edges, no blur.

## Component rules

- `components/ui/` is stock shadcn UI. Style from the outside; do not edit the
  generated primitives to add product-specific behaviour.
- Product components live in `components/<area>/` and compose the primitives.
- Every data view has an explicit loading skeleton, an empty state, an error
  state and success feedback. Sensitive screens also have a permission state.
- Forms use consistent labels, helper text, inline errors and a single primary
  action. Destructive actions require confirmation.
- Customer screens are mobile-first; the professional workspace and admin are
  desktop-optimised but stay usable on a tablet and a 390px phone.
- One surface per job: `/account` is the account home, `/settings` the only
  profile form, `/notifications` the only inbox. Legacy `/customer` and
  `/barber/notifications` redirect (query string preserved) instead of rendering
  a second view. Do not reintroduce duplicate forms, stats or quick-link cards.
- Discovery has one query/result component (`components/search/`). Result rows
  use its `profileHref` helper (`/b/<slug>`) and "all results" uses
  `allResultsHref` (`/map?q=…`); never build per-surface profile URLs by hand.

## Public shell

- Header: logo, optional breadcrumbs, one search icon. Public and customer
  pages show discovery links plus **Book**. Private workspace paths show a
  quiet **Workspace** (or **Admin**) label instead — never marketplace links.
  `/b/<slug>` is a public booking link, not a workspace.
- Menu and mobile More sheet open from that same header; both show the current
  role (`nav.customer`, `nav.workspace`, `nav.admin`) above role-aware links.
- Footer: three groups only — Help, legal, Telegram — plus a single CTA
  ("become a barber" for customers, "workspace" for professionals).
- Mobile bottom bar stays five icon+label tabs plus **More** at 390px, on a
  solid `bg-card` surface with a hairline top border. No blur in the shell.

## Landing page

One page, one story, no repeated rails:

1. One headline, one short subhead, a prominent **Open map** CTA and a single
   discovery query box.
2. One compact "available now" rail from the live search endpoint.
3. A short three-step how-it-works.
4. One barber CTA and a short trust line.
5. Footer.

Every destination is a real route: `/map`, `/barbers`, `/become-barber`,
`/help`. Decorative link cards and duplicate rails are out.

## Copy and language

Uzbek is the default; Russian and English are available from the header
switcher. Static strings go into `lib/i18n/locales/<locale>.ts` for all three
languages and are rendered with `<T k="..." />` or `useT()`. Prices use UZS
formatting, phones use +998, dates and times use Asia/Tashkent and come from
`lib/domain/time.ts` or `lib/client/date.ts` — never from `new Date()` during
render of a static page. Adding a key requires the same key in all three
locales; `npm run check:i18n` enforces parity.

## Maps and media

The map uses OpenStreetMap raster tiles (full Uzbekistan coverage, no API key)
with coordinates that come only from real profiles. Uploads are limited,
validated as images, and go through `lib/domain/upload.ts` to Appwrite Storage.
