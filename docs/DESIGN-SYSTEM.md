# Design system

`app/globals.css` is the single source of truth. Never hardcode a colour,
radius or shadow in a component: use the tokens exposed through Tailwind.

## Visual language

Premium, minimal, Apple-inspired — pure white light mode, deep black dark mode,
and confident neutral actions. The interface should feel calm, fast, and obvious.

- Light mode uses a pure white canvas, subtle borders, and restrained shadows.
- Dark mode uses true black for the canvas with elevated charcoal surfaces. Keep
  the same hierarchy and contrast discipline.
- `primary` is the main action colour: near-black in light mode, white in dark
  mode, with foreground-aware contrast. Use it for one primary action per view;
  keep secondary actions neutral.
- `glass-blur` and `glass-backdrop` are reserved for the sticky navbar, mobile
  tab bar, and dialog/sheet overlays. Prefer solid `bg-card` + `border-border`
  surfaces in product code. No decorative gradients, neon accents, or noisy
  shadows.
- Radius is soft and consistent (`--radius: 0.875rem`), with rounded controls and
  cards that still feel precise.

## Typography

Clean, confident sans-serif typography with clear hierarchy and generous spacing.

- `editorial-title` — large display heading (sans, bold, tight tracking) used for
  hero moments and key public names. Keep it sparse and purposeful.
- `page-title` — the primary heading for app, workspace and admin pages.
- `eyebrow` / `eyebrow-brand` — compact uppercase section labels; use sparingly.
- `numeric` — tabular figures for prices, dates and metrics.

Use the classes instead of repeating font-size/letter-spacing utilities. Font
sizes, weights and tracking live in `app/globals.css`, not in individual pages.

## Tokens

- Surfaces: `background`, `card`, `popover`, `muted` — solid.
- Text: `foreground`, `card-foreground`, `muted-foreground`.
- Controls: `primary` (neutral ink), `secondary`, `accent`, `destructive`,
  `border`, `input`, `ring` (neutral focus ring).
- Brand: `brand`, `brand-foreground`, `brand-strong` — aliases of the primary
  action family for links, emphasis, and small accents.
- Charts: `chart-1` … `chart-5` use neutral steps; sidebar tokens mirror the
  control palette.
- Surface helpers: `--glass-bg`, `--glass-border`, `--glass-shadow`,
  `--surface-sunken` — subtle edges and elevation.
- Shell blur helpers: `--glass-blur-bg`, `--glass-blur-shadow`, `--overlay-bg` —
  behind the `.glass-blur` and `.glass-backdrop` utilities only. The header
  supplies its own hairline `border-b border-border`; `glass-blur` adds no edge
  of its own.
- Quiet tint: `--brand-glow` — very low-contrast, used sparingly.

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
  profile form, `/notifications` the only inbox. Retired aliases are not served.
  Do not reintroduce duplicate forms, stats or quick-link cards.
- Discovery results and booking live together on `/book`. Result cards have one
  explicit Book action and a separate public-profile link; `/b/<slug>` remains
  a booking shortcut. The home page offers service shortcuts and a small set of
  live profiles, with the full directory and compact filters on `/book`.

## Public shell

- Header: mounted once by `app/(site)/layout.tsx`, never by a page. One
  full-width bar attached to the top — `sticky top-0 w-full`, a hairline
  **bottom-only** border and `glass-blur`. No floating rounded pill. The bare
  `/sign-in`, `/start` and `/b/<slug>` routes stay outside that group and render
  without it. Retired route aliases are not served.
- Left: logo + wordmark. The centre is empty: discovery lives on `/` and `/book`.
  There is **no Book button, breadcrumb, search dialog or Workspace/Admin badge**
  in the navbar. `/b/<slug>` remains a public booking shortcut.
- Right controls: a Moon/Sun theme button and one menu trigger. Search starts on
  the page itself. Language is **not** in the navbar.
- Menu trigger opens a right-side `Sheet` (~360px, full height, blurred
  backdrop). Header: logo + "icone" + close X. Body: role badge, role-aware
  links and a UZ/RU/EN language selector. Professionals get a clear
  Customer/Barber workspace switch; customer links remain available alongside
  workspace links. The group for the current area opens by default. Admin is a
  direct row. Help, legal and Telegram are footer-only — no menu groups or links
  for them.
  The one top-navbar menu sheet supplies the role-aware link groups
  (`visibleNavSections`) on every viewport.
- The sheet owns the language picker. Choosing a code calls `setLocale`, updates
  `document.documentElement.lang` and refreshes translated copy in place.
- Sheet and footer each end with one neutral outlined Sign in link and one
  role-aware CTA: brand-colored **Become a barber** for customers, charcoal **Workspace**
  for professionals, charcoal **Admin** for admins. Customers never see
  workspace or admin links.
- Footer: three groups only — Help, legal, Telegram — plus that single CTA.

## Mobile

- The bottom bar stays fixed with three role-aware tabs: customers get Home,
  Visits and Account; professionals get Today, Bookings and Manage. Admins keep
  their own management tabs.
  Only the active tab expands into a pill with its label beside the icon;
  inactive tabs show no text. Solid `bg-card` surface, hairline top border.
- The menu sheet is the full link list, including the language selector. There
  is no second "More" sheet.

## Booking flow

The booking flow guides customers through a solo barber's services, date and
time, then review. Completed stages remain directly reachable; the final review
shows the service, barber, date, time and price while the sticky summary
preserves context. Discovery filters remain optional and collapsed until
requested.

## Landing page

The home page is a direct marketplace entry:

1. A short editorial headline and one search field for a barber, service or
   place.
2. Service shortcuts to matching `/book` results.
3. A small, live sample of profiles with a direct booking action and a separate
   profile link.
4. The full directory, filters and multi-step booking remain on `/book`.

Avoid decorative feature cards or copy that implies a profile, price or
availability is verified when the underlying data does not say so.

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
for location context; coordinates come only from real profiles. Search results
use profile cards and live booking links. Uploads are limited, validated as
images, and go through `lib/domain/upload.ts` to Appwrite Storage.
