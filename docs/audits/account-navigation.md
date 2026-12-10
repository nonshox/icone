# Account, workspace and navigation architecture audit

Status: discovery only. No navigation redesign was implemented in A6.
Evidence: the route tree, layouts, navigation components, role gates and API
guards. See ADR 0018 for the identity/workspace model established by A6.

> **Update:** the workspace context, profile menu and route consolidation were
> implemented later in Phase 3 (ADR 0019), the unique `barbers.user` index was
> replaced with a non-unique key index in Phase 4, the navbar/profile
> dropdown/notification panel were implemented in Phase 6, and private
> workspace URLs were made stable with persistent context in ADR 0020. This
> document remains the discovery snapshot that motivated them.

## 1. Current route map

### Public / customer
| Route | Purpose |
| --- | --- |
| `/` | Discovery landing |
| `/book` | Search, filters, map, booking sheet |
| `/b/[slug]` (+ portfolio, services) | Canonical public profile |
| `/barbers` | Public directory (legacy `/barbers/[id]` redirects) |
| `/services`, `/services/[slug]` | Public service SEO pages |
| `/cities`, `/cities/[slug]`, `/blogs`, `/blogs/[slug]`, `/brand`, `/features/**`, `/for-barbers/**`, `/about`, `/help`, `/support`, `/legal/**` | Static/SEO/support surfaces |
| `/bookings`, `/bookings/[id]` | Customer visits and one visit |
| `/account` | Customer profile/prefs/logout |
| `/notifications` | Customer inbox |
| `/become-barber` | Apply / create a pending workspace |
| `/sign-in`, `/start` | Auth and role redirect |

### Professional
| Route | Purpose |
| --- | --- |
| `/workspace` | Agenda, pending queue, walk-in editor |
| `/barber-account` | Tabs: profile, services, bookings, customers, schedule |
| `/barber-account/{bookings,clients,manage,services}` | Redirects into the tab query |
| `/portfolio` | Portfolio management |
| `/settings` | Professional location/policy/notifications |

### Admin
`/admin` (dashboard), `/admin/users`, `/admin/barbers`, `/admin/schedule`,
`/admin/appointments`, `/admin/support`, `/admin/settings`.
`/admin/moderation` redirects to support. `/admin/applications` has an API but
no page.

### Chrome
- Header: logo, theme toggle, menu sheet. **No profile dropdown and no avatar.**
- Menu sheet: role-aware customer/professional links, language selector,
  sign-in or admin button. Admin links are not in the sheet body; the admin
  button is in the footer of the sheet.
- Footer: public/company/blog/legal links.
- Mobile bottom tabs: admin tabs when `role === admin`; else professional tabs
  when a workspace exists; else customer tabs.
- Admin tabs: dashboard, appointments, users.
- Professional tabs: workspace, barber-account bookings, barber-account manage.
- Customer tabs: home, my visits, account.

### Gates
- `proxy.ts`: cookie-presence redirect for protected paths (not authentication).
- `BarberGate`: signed in and `summary.professional`.
- `AdminGate`: `profile.role === "admin"`.
- API: `requireUser`, `requireCap`, `requireWorkspace`, `requireAdmin`.

## 2. Role-context matrix

| Context | How it is determined today | Where it lands |
| --- | --- | --- |
| Customer | Every signed-in account | `/account`, `/bookings` |
| Professional | At least one barber workspace | `/workspace`, `/barber-account` |
| Admin | `users.role === "admin"` | `/admin` |
| Customer + barber | role may stay `client`; workspace exists | customer home unless role is barber |
| Admin + barber + customer | `role === "admin"` wins | `/admin` after sign-in; mobile tabs are admin-only |
| Guest | no session | public pages, `/sign-in` |

One Appwrite session serves all contexts. There is no separate admin or barber
authentication, which is correct and should stay.

## 3. Confirmed findings

1. **No account/profile dropdown.** The header has no avatar, name, workspace
   switcher or quick account actions.
2. **Role decides the whole navigation.** `/start` and the mobile tabs collapse a
   multi-context account to one role. An admin+barber lands in admin and loses
   the barber/customer tabs; a barber who is also a customer loses the customer
   tabs on mobile.
3. **Workspace switching does not exist in the UI.** After A6 the actor can own
   several workspaces, but every screen without an explicit `barber` parameter
   acts on the deterministic primary.
4. **Settings are split and misnamed.** `/settings` is professional-only but
   `/help` links every user there; customers are redirected to `/account`.
   Professional settings also live in `/barber-account` and `/portfolio`.
5. **Overlapping professional routes.** `/workspace` (agenda),
   `/barber-account` bookings tab, and `/barber-account` tabs for services,
   customers and schedule duplicate the same jobs as `/portfolio` and
   `/settings`.
6. **Three logout actions:** `/account`, `/barber-account` profile tab and
   `/settings`.
7. **Admin IA gaps.** Applications has no page; moderation is a redirect;
   platform switches/notice APIs and schedule management were not reachable from
   the admin settings page (schedule now has its own page after A5).
8. **Feature links exist without features:** `favorites.*` dictionary keys and
   `customer.savedChairs`, but no favorites route or collection; `msg.*` keys and
   a `ConversationRecord` type, but no messages collection or UI.
9. **Internal ids appear in admin screens** (account id, booking id, portfolio
   file ids). That is acceptable for administrators, but they should not appear in
   customer surfaces. Public profile breadcrumbs deliberately hide the slug.
10. **Direct URL protection is layered but role-based:** cookie guard, page
    gates and API guards. A barber opening another workspace's `/barber-account`
    gets the primary workspace, not a 403; a customer opening `/admin` is
    redirected by `AdminGate`.

Ambiguous/product decisions required: whether a user may own multiple workspaces
(the A6 data model allows it), whether staff memberships return, whether
favorites/messages are real features, and whether admin is a role or a
capability.

## 4. Target principles evaluated

| Principle | Verdict |
| --- | --- |
| One profile dropdown | Correct; currently absent. It should replace the role-specific link clusters in the menu sheet. |
| Customer workspace | Exists (`/account`, `/bookings`, `/notifications`). Favorites needs a real feature before a link. |
| Barber workspace(s) | Exists, but needs a switcher and a single route namespace. |
| Admin cabin | Exists as `/admin`; needs applications, reviews and platform settings to match real responsibilities. |
| Account settings | Needs one shared component; today it is split. |
| Single logout | Correct; today there are three. |
| Keep customer and barber profiles distinct | Correct: `users` is the account, `barbers` is the workspace. Do not merge rows. |
| Admin as capability, not account | Correct direction. Keep one identity. |

## 5. Identity and workspace questions

1. **Should `users` remain the canonical authentication identity?** Yes. It is
   keyed by the Appwrite auth user id and every other record references it.
2. **How should barber profiles reference that identity?** `barbers.user` is the
   ownership link; `barbers.$id` stays the workspace id. For staff or multiple
   owners, add `workspace_members` later instead of overloading `user`.
3. **How should admin access be represented?** As a capability derived from the
   account (`platform.admin`), not a separate account. Today it is
   `users.role === "admin"`; the UI should eventually check a capability set so a
   user can be admin without losing the customer/barber contexts.
4. **How do users with multiple barber workspaces choose one?** A workspace
   switcher fed by `Actor.workspaces`; the choice is part of the route
   (`/workspace/[slug]`) and remembered for bare `/workspace`.
5. **How does the active workspace affect navigation, routes, permissions and
   dashboard data?** The route segment is authoritative; the server resolves the
   workspace and verifies membership before rendering or querying. APIs receive
   the workspace id and re-check `onBarber`.
6. **How does the switcher show only authorized workspaces?** It renders
   `actor.workspaces` (already filtered server-side) plus the admin cabin only
   when the capability is present. Never trust a client list.
7. **How does switching preserve identity?** It does not touch the Appwrite
   session cookie. It navigates to another workspace route and optionally stores
   the last choice in a preference cookie.
8. **How is direct URL access protected?** Every workspace page resolves the
   requested workspace and checks `onBarber(actor, workspaceId)` (or admin
   capability); failure is 404/403 before data loads. APIs do the same.

## 6. Proposed information architecture

### Header profile dropdown
```
[avatar/name]
  Customer
    Account
    My bookings
    Notifications
    Favorites            (only when the feature exists)
  Workspaces
    Ali Barber           ✓ active   -> /workspace/ali-barber
    Barber Two                     -> /workspace/barber-two
    + Create workspace             (existing onboarding)
  Administration         (capability)
    Admin cabin                    -> /admin
  ─────────────
  Account settings                 -> /account/settings
  Language                         (or keep in the menu sheet)
  Log out                          (the only logout)
```
The main menu sheet keeps public navigation (book, services, barbers, cities,
blog, about, help, support, legal, Telegram). Role links move into the dropdown.

### Customer area
```
/account                 hub
  /account/bookings      (or /bookings kept as a redirect)
  /account/notifications
  /account/favorites     (future)
  /account/settings
```

### Barber workspace
```
/workspace                        -> redirect to last/primary
/workspace/[slug]                 Overview
  /appointments                   agenda + walk-in
  /schedule                       hours, breaks, exceptions (A5)
  /services
  /customers
  /profile                        public profile settings
  /portfolio
  /reviews
  /settings                       policies, notifications, location
```
`/barber-account*`, `/portfolio` and `/settings` become redirects.

### Admin cabin
```
/admin                   Overview
  /users                 accounts, roles, workspace links
  /workspaces            barber/workspace records (was /admin/barbers)
  /schedule              hours, breaks, exceptions (A5)
  /appointments
  /applications          (page for the existing API)
  /reviews               moderation
  /support
  /settings              platform switches, notice, categories/places
```
`/admin/moderation` redirects to reviews/support.

### Mobile tabs
Tabs follow the active context, not the account's role:
- customer: Home, Book, Visits, Account
- professional: Today, Calendar, Clients, Menu
- admin: Dashboard, Appointments, Users, Menu
The Menu tab opens the profile dropdown/sheet so contexts are switchable on
mobile too.

## 7. Current versus proposed route map

| Current | Proposed | Migration |
| --- | --- | --- |
| `/account`, `/bookings`, `/notifications` | `/account/*` | Keep `/bookings` and `/notifications` as redirects |
| `/workspace`, `/barber-account*`, `/portfolio`, `/settings` | `/workspace/[slug]/*` | Redirect old routes; keep the tab query as a redirect |
| `/admin/barbers` | `/admin/workspaces` | Redirect |
| `/admin/moderation` | `/admin/reviews` or support | Redirect |
| `/admin/applications` (missing) | `/admin/applications` | New page over the existing API |
| `/settings` for customers | `/account/settings` | Fix the help link and redirect by role |
| Three logout buttons | One dropdown action | Keep redirects after logout |

## 8. Implementation sequence

1. **Workspace context resolver** (foundation): `activeWorkspace(actor, slugOrId)`,
   `/workspace/[slug]` routes, redirects from old ones. A6 already provides
   `Actor.workspaces`.
2. **Header profile dropdown and switcher** using the resolved workspaces; keep
   the public menu sheet.
3. **Mobile tab context** from the active workspace.
4. **Consolidate settings and logout** into shared components.
5. **Reorganize the barber workspace** into the tab set above; retire duplicates.
6. **Admin cabin**: applications page, reviews/support split, platform settings,
   then rename `/admin/barbers` to workspaces if the data model is renamed.
7. **Customer favorites/messages** only after the product builds the features.
8. **Remove old routes** after redirects have run for a release.

Each step can ship independently; none requires a new authentication identity.

## 9. Migration implications

- **Session:** unchanged. The switcher changes a route/preference, never the
  Appwrite session.
- **URLs:** new workspace routes are canonical; redirects protect bookmarks and
  the Telegram Mini App history.
- **Permissions:** UI capability checks must be backed by server checks; a
  hidden menu item is not authorization.
- **Data:** `barbersForUser()` already returns multiple workspaces. A
  `workspace_members` table is only needed if staff or multiple owners return;
  do not add it just for the switcher.
- **Admin:** moving from `role === admin` to a capability is a compatibility
  layer (`capabilities()` derived from role) before changing data.
- **Redirects:** avoid chains; one hop per old route, and keep public `/b/<slug>`
  unchanged for SEO.

## 10. Risks

- Primary-workspace selection can change data shown between requests if
  multiple workspaces sort differently after a link change.
- A stale workspace preference after unlink must fall back to another
  authorized workspace or the customer home, never an unauthorized one.
- Suspended workspaces must disappear from the switcher and direct routes.
- Moving links without redirects breaks Telegram bookmarks and search results.
- Admin tabs can become a dumping ground; order them by real responsibilities.
- Adding favorites/messages before the features exist creates dead links.
- The role→capability migration must not lock out the current sole admin.
