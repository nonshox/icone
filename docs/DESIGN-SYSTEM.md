# Design system

`app/globals.css` is the single source of truth. Never hardcode a colour,
radius or shadow in a component: use the tokens exposed through Tailwind.

## Visual language

CLEAN, MODERN, MINIMAL, PROFESSIONAL, mostly WHITE — inspired by form24, but
the product remains icone.

- Light surfaces are **white**: `background` is a clean near-white, `card` and
  `popover` are solid white with a 1px `border`. Content cards stay solid.
- Dark mode is a **near-black** canvas with the same token names and solid
  surfaces, inverted. Check every screen in both themes and at 390px width.
- Text is restrained charcoal (`foreground`) with quieter secondary copy
  (`muted-foreground`).
- `primary` is a confident blue (the shadcn Button default). Keep the blue for
  one main action per view. `foreground`/`background` give a charcoal/black
  secondary button for balance; do not repaint every control blue.
- `glass-blur` and `glass-backdrop` are the only blurred surfaces: the sticky
  navbar and dialog/sheet overlays. They composite a soft, apple-like blur.
  `glass` and `glass-soft` are plain solid utilities kept for older cards —
  prefer `bg-card` + `border-border` in new product code. No ambient gradients
  or neon accents.

## Tokens

- Surfaces: `background`, `card`, `popover`, `muted` — solid.
- Text: `foreground`, `card-foreground`, `muted-foreground`.
- Controls: `primary` (blue), `secondary`, `accent`, `destructive`, `border`,
  `input`, `ring` (blue focus ring).
- Brand: `brand`, `brand-foreground`, `brand-strong` — the same blue family,
  used for state, links and small punctuation on top of `primary`.
- Charts: `chart-1` … `chart-5`; sidebar tokens mirror the control palette.
- Surface helpers: `--glass-bg`, `--glass-border`, `--glass-shadow`,
  `--surface-sunken` — hairline edges, no blur.
- Shell blur helpers: `--glass-blur-bg`, `--glass-blur-border`,
  `--glass-blur-shadow`, `--overlay-bg` — behind the `.glass-blur` and
  `.glass-backdrop` utilities only.
- Quiet tints: `--brand-glow`, `--cool-glow` — blue, used sparingly.

## Component rules

- `components/ui/` is stock shadcn UI (Base UI primitives). Style from the
  outside; do not edit generated primitives to add product-specific behaviour.
  `components/ui/sheet.tsx` is the right-side sheet built on Base UI Dialog:
  blurred backdrop, panel from the right, Escape/backdrop close, focus trap
  and restore, dialog roles.
- Product components live in `components/<area>/` and compose the primitives
  (Button, Input, Select, Badge, Separator, Card, Sheet, DropdownMenu).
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

- Header: one full-width bar attached to the top — `sticky top-0 w-full`,
  hairline bottom border and `glass-blur`. No floating rounded pill.
- Left: logo + wordmark, then breadcrumbs on desktop. Center/right: discovery
  links (`Barbers`, `Map`, `Services`) on public pages only. There is **no Book
  button in the navbar**. Private workspace paths show a quiet Workspace/Admin
  badge instead of marketplace links; `/b/<slug>` is public.
- Right controls live in the navbar itself on every viewport: compact UZ/RU/EN
  dropdown with full language names, a Moon/Sun theme icon button, search and
  the menu trigger.
- Menu trigger opens a right-side `Sheet` (~360px, full height, blurred
  backdrop). Header: logo + "icone" + close X. Body: role badge and collapsible
  groups with icon + chevron — Discovery (Barbers, Map, Services), Account
  (Visits, Saved, Messages, Waitlist), For barbers, Admin, Help, Legal,
  Telegram. The desktop and mobile More sheets share the same role-aware
  link groups (`MenuSections`) and footer.
- The sheet does **not** duplicate the theme button: `nav.appearance` is a short
  label pointing to the navbar controls.
- Sheet and footer each end with one neutral outlined Sign in link and one
  role-aware CTA: blue **Become a barber** for customers, charcoal **Workspace**
  for professionals, charcoal **Admin** for admins. Customers never see
  workspace or admin links.
- Footer: three groups only — Help, legal, Telegram — plus that single CTA.

## Mobile

- The bottom bar stays fixed with icon+label tabs and the same role-aware
  grouping; customers get five tabs plus More, professionals and admins get
  their own four tabs plus More. It uses a solid `bg-card` surface with a
  hairline top border.
- More opens the same right-side Sheet as the desktop menu. Theme and language
  controls are in the sticky navbar, not in the bottom bar or its sheet.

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
