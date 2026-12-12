# Website Studio V1: audit of master

Base: `origin/master` at `27c16d0` (PR #68). Read before any code was written.

## Existing, adapt, create

| Area | Existing on master | Decision |
| --- | --- | --- |
| Public page `/business/[slug]` | `app/(site)/business/[slug]/page.js`, inside the InnovaCare Tax header and footer | **Adapt**: same URL, moved to a route group with its own layout, so the business's brand replaces ours |
| Booking page `/business/[slug]/book` | Page + `PublicBookingForm.js` | **Keep** the page and URL. **Adapt** the form so the same component also runs inside a dialog |
| Availability and booking APIs | `/api/public/business/[slug]/availability`, `/bookings` | **Keep**, called as they are. No second booking system |
| Guest booking link `/b/[code]`, `/booking/[token]` | Exists | **Keep** |
| Services, prices, duration, photo | `taxBusinessServices` through `publicServices()` | **Keep** as the source of truth |
| Name, tagline, description, contact, address, hours, logo, cover | `bizProfiles` through `resolveBusiness()` | **Keep**. The Studio links to the profile form and never copies these fields |
| Portfolio | `bizPortfolio`, `listPortfolio()` | **Keep** |
| Gallery lightbox | `components/PublicGallery.js` (no focus trap, no swipe, no back button) | **Replace** by the Studio gallery; its only user was the public page |
| Reviews | `publicFeedback()`: featured **and** consented only | **Keep**. The page averaged the featured reviews; an average over hand-picked reviews is misleading, so only the individual ratings stay |
| Team | `publicStaff()`: active and bookable | **Keep** |
| QR code | `components/mobile/ShareProfile.js` (`?src=qr`), `components/QrWelcome.js` | **Reuse** both |
| View and click counts | `countView()`, `TrackedLink`, `/api/directory/event` | **Keep** |
| Directory, Find, unclaimed listings, Claim flow | `lib/directory*.js`, `app/(site)/business/directory/**`, `app/(platform)/find` | **Keep untouched**. They link to `/business/[slug]`, which does not move. Ranking does not read the website config |
| Countries | `lib/regions.js` (currency, phone, address, zones) | **Reuse** |
| Publication | `bizProfiles.status` (DRAFT / PUBLISHED) + plan check in `resolveBusiness()` | **Keep** as the only switch that makes a page public |
| Plans | `lib/plans.js`, `lib/entitlements.js`, `proxy.js` | **Adapt**: website capabilities on top of the existing `PUBLIC_PAGE` feature. No price or product change |
| Owner portal | `app/portal/layout.js`, `portal/business/profile` | **Adapt**: one menu entry |
| Business app | `app/m/business/settings`, `share` | **Adapt**: one settings entry, which opens the same Studio |
| Client app `/m/client/business/[slug]` | Native-style screen with report/block | **Keep untouched** |
| SEO | Metadata, LocalBusiness JSON-LD (no country, no hours), sitemap | **Adapt**: own title, country, hours, services |
| Website config, templates, theme, sections, history | Nothing | **Create** |
| Dialogs with focus trap, Escape, focus restore, back button | `components/mobile/Sheet.js` (Escape only) | **Create** one shared dialog on the native `<dialog>` element |

## Constraints found

1. **Firestore rules are near the expression limit, and are deployed by hand.** The config is stored in `bizWebsites/{businessId}`, a server-only collection like `taxBilling` or `guestLinks`: no client rule matches it, so the catch-all denies every client. Zero expressions added, no rules deploy needed. The rules suite proves the denial.
2. **`frame-ancestors 'none'`** is set by both Next and Firebase Hosting, so an iframe preview would mean weakening a security header in two places. The preview renders the real components in the page, and the templates use **container queries**, so a 390 px frame gives the real mobile layout.
3. **Firebase Hosting forwards only `__session`.** Nothing in the Studio reads another cookie.
4. **`bizProfiles` accepts no new top-level field** in the rules: one more reason for a separate document.
5. **CSP `font-src 'self'`**: fonts come from `next/font`, which hosts them with the app.
6. The root layout's title template is "… | InnovaCare Tax" and its Twitter image shows a tax office. A business's own site must override both.
