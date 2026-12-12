# Organic growth, local SEO and distribution

Status: strategy grounded in the product that exists today. No fake
locations, reviews, accounts or backlinks.

## 1. What icone is (and is not) locally

icone is an online marketplace. It has no customer-facing barbershop, so it
must **not** create a Google Business Profile as if it were a salon. Local SEO
for icone means:

- accurate city/service landing pages (only when coverage is real),
- consistent brand name, URL and description across the web,
- links from real local businesses, media and communities.

Individual barbers are separate real-world businesses. They may have their own
Google Business Profile; icone can help them do it correctly (see §3).

## 2. Priority order

1. **Barber partnerships.** Every active professional is a distribution node:
   their profile link, QR code and shared portfolio reach their own customers.
2. **Profile sharing.** The share dialog supports copy, native share,
   Telegram, WhatsApp and a QR image. Encourage barbers to put the QR at the
   chair and in stories.
3. **Service and city pages.** Only pages with real supply: a service page
   links to real barbers offering it; a city page appears only when a
   professional is listed there.
4. **Directories and local media.** Uzbek business directories, tech/media
   outlets, Telegram channels about Tashkent life, barbering schools.
5. **Grooming educators.** Interview or collaborate with barber trainers;
   publish genuinely useful material, not guest-post filler.
6. **Customer reviews.** Collected only from real completed visits through the
   product's review flow; never seeded or edited for marketing.

## 3. Google Business Profile guidance (for barbers, not icone)

Give barbers a checklist, not a managed fake listing:

- Create a profile only for a real business with a real, staffed address.
- Use the exact business name, consistent address and phone.
- Choose the closest category (barber shop / hair salon), add services and
  real photos.
- Link to their icone profile as the booking URL.
- Ask every customer for an honest review after the visit; never buy reviews.
- Keep hours updated; respond to reviews.

## 4. QR and offline distribution

- The profile share dialog already generates a QR of the canonical URL.
- Print a small card for the chair: name, QR, `icone.uz/b/<slug>`.
- Give new barbers their QR at onboarding; include it in the workspace.

## 5. Backlinks that are worth earning

| Source | How | Why it is legitimate |
| --- | --- | --- |
| Barber partners' sites/socials | They link their icone profile | They are listed and benefit |
| Local media / tech press | Launch and growth story | Editorial coverage |
| Barbering schools | Free educational resource | Genuine collaboration |
| Startup directories (UZ) | Listing with a real description | Standard directory |
| Telegram channels | Share useful articles | No fake accounts |
| GitHub / open source | If a component is open-sourced | Real work reference |

Not allowed: paid link networks, PBNs, automated comments, fake social
profiles, review exchanges, hidden links.

## 6. Social and content distribution

- One canonical article URL; share it rather than duplicating the text.
- Uzbek/Russian captions per audience; do not machine-translate blindly.
- Portfolio-based content (before/after with the barber's consent) is the most
  shareable asset.
- Track outbound links with UTM parameters:
  `utm_source=telegram&utm_medium=social&utm_campaign=<topic>`; never put UTM
  parameters in canonical URLs.

## 7. Referral support (scoped, not built yet)

No referral system exists. A minimal future version, if approved:

- Every barber has a shareable profile URL (already true).
- A referred professional signs up through `/become-barber`.
- Attribution is stored once (referrer workspace id) and reviewed by an admin;
  no automatic payout or discount until a product decision exists.

Do not advertise a referral bonus on public pages before it is implemented.

## 8. Trust signals that also help SEO

- Real professional profiles with portfolio, prices and hours.
- Published reviews only from completed visits.
- Clear support (`/support`) and help (`/help`) pages.
- Honest platform description (online marketplace, no physical shop).
- Consistent Organization data across the site, Telegram and social profiles.

## 9. Brand spelling and entity consistency

People type the brand in several ways: `icone`, `icon`, `ikon`, `icône`,
`ic one`, `иконе`, `icone.uz`. The response is entity consolidation, not one
page per spelling:

- one official spelling (`icone`) used consistently in title, logo alt,
  Organization name and social handles;
- `alternateName` on Organization/WebSite for the typed variants;
- one strong `/brand` page that explains the name and answers "icone or
  icon?";
- external mentions that use the correct name and link to `icone.uz`.

Never register misspelled domains, create doorway pages for each variant, or
claim to be the generic word "icon". Ranking for the bare word "icon" is not a
realistic or desirable target; ranking for brand-intent variants (`icon barber
Tashkent`, `иконе Ташкент`) is.

## 10. Quarterly checklist

- Broken-link and 404 audit.
- Check canonical/robots for every new route.
- Check that sitemap entries all return 200 and are indexable.
- Review Search Console queries for new city/service demand.
- Re-check every public claim (prices, cities, features) against the product.
