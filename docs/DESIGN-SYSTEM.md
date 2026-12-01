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

## Typography

One editorial layer gives the product its character; the rest stays precise and
operational.

- `editorial-title` — Instrument Serif, reserved for the landing hero and the
  two public profile names. It is a commercial signature, not a page template.
- `page-title` — the one sans heading for every app, workspace and admin page.
- `eyebrow` / `eyebrow-brand` — tokenised uppercase section labels; the brand
  variant is used only for customer-facing context, never in dense tables.
- `numeric` — tabular figures for prices, dates and metrics.

Use the classes instead of repeating font-size/letter-spacing utilities. Font
sizes, weights and tracking live in `app/globals.css`, not in individual pages.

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
- Shell blur helpers: `--glass-blur-bg`, `--glass-blur-shadow`, `--overlay-bg` —
  behind the `.glass-blur` and `.glass-backdrop` utilities only. The header
  supplies its own hairline `border-b border-border`; `glass-blur` adds no edge
  of its own.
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
- Discovery has one query/result component (`components/search/`) and one
  surface (`/book`). Result rows open the public barber/shop profile; `/b/<slug>`
  remains a booking shortcut. "All results" uses `allResultsHref`
  (`/book?q=…`); use the shared navigation helpers rather than building URLs
  by hand.

## Public shell

- Header: mounted once by `app/(site)/layout.tsx`, never by a page. One
  full-width bar attached to the top — `sticky top-0 w-full`, a hairline
  **bottom-only** border and `glass-blur`. No floating rounded pill. The bare
  `/sign-in`, `/start`, `/customer` and `/b/<slug>` redirects stay outside that
  group and render without it.
- Left: logo + wordmark, then breadcrumbs on desktop. The centre is empty:
  discovery lives in `/book`, not in duplicate navbar links. There is **no Book
  button in the navbar and no Workspace/Admin badge**. `/b/<slug>` is public.
  Public barber profiles also show a compact breadcrumb on mobile.
- Right controls live in the navbar itself on every viewport: an icon-only
  search trigger, a Moon/Sun theme icon button (`ThemeControl`) and the menu
  trigger. No search field in the bar; the dialog owns the input. Language is
  **not** in the navbar.
- Menu trigger opens a right-side `Sheet` (~360px, full height, blurred
  backdrop). Header: logo + "icone" + close X. Body: role badge, role-aware
  links and a UZ/RU/EN language selector. Professionals get a clear
  Customer/Barber workspace switch; customer links remain available alongside
  workspace links. The group for the current area opens by default. Admin is a
  direct row. Help, legal and Telegram are footer-only — no menu groups or links
  for them.
  The one top-navbar menu sheet supplies the role-aware link groups
  (`visibleNavSections`) on every viewport.
- The sheet does **not** duplicate the theme button; it owns the language picker.
  Choosing a code calls `setLocale`, updates `document.documentElement.lang`
  and refreshes all `<T>`/`useT()` copy without a second overlay or console
  error.
- Sheet and footer each end with one neutral outlined Sign in link and one
  role-aware CTA: blue **Become a barber** for customers, charcoal **Workspace**
  for professionals, charcoal **Admin** for admins. Customers never see
  workspace or admin links.
- Footer: three groups only — Help, legal, Telegram — plus that single CTA.

## Mobile

- The bottom bar stays fixed with icon-only tabs and the same role-aware
  grouping; customers get Home, Book, Visits and Account; professionals get
  Today, Bookings, Clients and Manage. Admins keep their four admin tabs.
  Only the active tab expands into a pill with its label beside the icon;
  inactive tabs show no text. Solid `bg-card` surface, hairline top border.
- Saved and workspace settings remain reachable in the menu/account screen.
  There is no second "More" sheet. The top navbar's one menu sheet is the full
  link list, including the language selector; theme stays in the navbar.

## Booking flow

The booking sheet guides customers through four focused stages: services,
professional, date and time, then review with optional details and confirmation.
Completed stages remain directly reachable; the final review shows the service,
professional, date, time and price while the sticky summary preserves context.
Discovery filters remain optional and collapsed until requested.

## Landing page

One screen, one action, nothing else competing:

1. A short eyebrow, one headline and one line of subtitle copy.
2. One compact card: a query field, the location control (geolocation, region,
   district, optional radius) and the time control (Today/Tomorrow plus three
   windows). A selected region supplies a radius center; device location is
   more precise.
3. One primary **Find barbers** button linking to `/book` with `q`, `city`,
   `district`, `lat`, `lng`, `radius`, `from`, `to` and `date` encoded.
4. Footer.

There are no inline results, rails, steps or FAQ on `/`. Results and booking
live only on the search/book page. Decorative link cards are out.

## Copy and language

Uzbek is the default; Russian and English are available from the language
selector in the menu sheet. Static strings go into `lib/i18n/locales/<locale>.ts` for all three
languages and are rendered with `<T k="..." />` or `useT()`. Prices use UZS
formatting, phones use +998, dates and times use Asia/Tashkent and come from
`lib/domain/time.ts` or `lib/client/date.ts` — never from `new Date()` during
render of a static page. Adding a key requires the same key in all three
locales; `npm run check:i18n` enforces parity.

## Maps and media

The map uses OpenStreetMap raster tiles (full Uzbekistan coverage, no API key)
with coordinates that come only from real profiles. Uploads are limited,
validated as images, and go through `lib/domain/upload.ts` to Appwrite Storage.
