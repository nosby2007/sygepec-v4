# InnovaCare Website Studio V1

Every business page at `/business/<slug>` is now a complete website in the business's own colors, and its
owner chooses the look in the Website Studio. The audit made before the work is in
[WEBSITE-STUDIO-AUDIT.md](WEBSITE-STUDIO-AUDIT.md).

| Luxury | Modern | Corporate | Creative |
| --- | --- | --- | --- |
| ![Luxury on a computer](website-studio/luxury-desktop.jpg) | ![Modern on a computer](website-studio/modern-desktop.jpg) | ![Corporate on a computer](website-studio/corporate-desktop.jpg) | ![Creative on a computer](website-studio/creative-desktop.jpg) |
| ![Luxury on a phone](website-studio/luxury-mobile.jpg) | ![Modern on a phone](website-studio/modern-mobile.jpg) | ![Corporate on a phone](website-studio/corporate-mobile.jpg) | ![Creative on a phone](website-studio/creative-mobile.jpg) |

The Studio: [computer](website-studio/studio-desktop.jpg), [phone](website-studio/studio-mobile.jpg).
Dialogs: [service](website-studio/dialog-service-desktop.jpg), [booking on a phone](website-studio/dialog-booking-mobile.jpg).
The business, people and reviews in these pictures are invented demo data.

## What changes on release day

- **Every published business gets the new page at once**, in the Modern template, without doing anything.
  Nothing else becomes public: unpublished businesses still answer 404.
- Addresses do not change: `/business/<slug>`, `/business/<slug>/book`, booking links and printed QR
  codes (`?src=qr`, with the welcome screen) work as before.
- The page no longer shows an average score. Featured reviews are a selection made by the business, so an
  average of them would mislead. Each review keeps its own stars.
- No database migration, no new security rule, no new environment variable, no new npm package.

## Guide for owners

1. Open **Website Studio** in the business portal, or **Settings > Website Studio** in the Business app.
2. Pick a template, then colors, font, buttons and menu style. Show, hide, reorder and rename sections.
3. Check the result in the preview at computer, tablet and phone size, or with **Full page**. Changes are
   saved as a draft by themselves. Visitors do not see them.
4. **Publish** makes the draft live.
5. **Discard changes** returns the draft to the live design. **Published versions** keeps the last 10 with
   date and author; **Use as draft** brings one back, and Publish makes it live.

Names, prices, photos, hours, team and reviews are edited where they always were. Each section in the
Studio links to the right screen. A section with nothing to show stays hidden.

If the business page itself is not published, the Studio says so and links to the profile.

## Architecture

| Part | Where |
| --- | --- |
| Design format, defaults, validation | `lib/website-config.js` (pure, shared by server and Studio) |
| Colors and contrast | `lib/website-theme.js` |
| Draft, publish, restore, history | `lib/website.js`, `app/api/business/website/route.js` |
| What a plan may do | `lib/website-capabilities.js` |
| Business records to page data, structured data | `lib/website-view.js`, `lib/website-data.js` |
| Public page | `app/(bizsite)/business/[slug]/page.js` |
| Website, dialogs, templates, styles | `components/website/` |
| Studio and full-page draft preview | `app/portal/business/website/`, `app/(bizsite)/portal/business/website/preview/` |

**Data.** One document per business, `bizWebsites/{businessId}`: draft, published design, revision, history.
It holds only the design (`schemaVersion: 1`); business data is never copied. No client rule matches the
collection, so every direct read or write is refused, and `firestore.rules` does not grow. The server uses the
signed-in owner's own ID and never one sent by the browser.

**Validation.** The server accepts only listed templates, fonts, button and menu styles, `#rrggbb` colors
and short plain-text titles. There is no HTML, CSS or script field. A damaged or newer document falls back to
the defaults and never breaks a page. Two open windows cannot overwrite each other: the second one gets a
message to reload (409).

**Colors.** Text colors are adjusted until they reach a 4.5:1 contrast on the template's background. The
Studio tells the owner when that happens.

**Preview.** The Studio draws the real public components, not a copy. The styles follow the width of their
container, so a 390 px frame shows the phone layout. An iframe was not possible: our pages refuse to be framed
(`frame-ancestors 'none'`), and that protection stays.

**Booking.** The booking window (`components/website/BookingFlow.js`) has four steps: service, day and time
(month calendar), details, review. The steps, colors, fonts and corners follow the template, and a summary
shows the price, and the deposit if any, from start to end. It uses the existing availability and booking
routes (`components/booking-client.js`). In the Studio it shows sample times and books nothing. The
separate `/book` page keeps its own form.

**Dialogs.** Native `<dialog>`: focus stays inside and returns to the button, Escape and the Back button
close it, phones get a bottom sheet or a full screen that respects the notch, and reduced motion is honored.

**Plans.** Every Studio feature comes with the existing `PUBLIC_PAGE` feature, so no price or product
changes. Moving one to a higher plan later is one line in `lib/website-capabilities.js`; the server
already checks it on every save and publish.

**Countries.** Currency, address, region names and opening hours follow the business's country
(`lib/regions.js`).

**Search engines.** Rendered on the server, with the business's own title, description, canonical address,
share image and `LocalBusiness` data made only from what the owner entered.

### Dependencies

No npm package was added. Four fonts (Playfair Display, Cormorant, Space Grotesk, Fraunces) come
through `next/font`, which downloads them at build time and serves them from our own site.

### Existing files changed

- `app/(site)/business/[slug]/page.js`: replaced by the new page in `app/(bizsite)`, which has no InnovaCare header.
- `components/PublicGallery.js` and its styles: removed, the new gallery replaces them.
- `components/PublicBookingForm.js`: moved; its two requests are shared with the booking window.
- `components/DirectoryTrack.js`: its counting function is shared, so the same events are counted.
- `app/portal/layout.js`, `app/m/business/settings/page.js`, `lib/tours.js`: one entry each.
- `lib/plans.js`, `lib/audit.js`, `lib/account-deletion.js`: the new paths, the publish event, and deletion of
  the design with the account.

## Checks

Run on this branch after merging master, on Windows with the Firebase emulators:

| Check | Result |
| --- | --- |
| `npm run build` | passes |
| `npm test` | 425 of 425 pass |
| `npm run test:rules` | 57 of 57 pass |
| `npm run test:integration` | 73 of 73, then the 11 new website tests of 11 |
| `npx eslint .` | 7 problems, the same 7 as on master before this work, none in new files |

In Chrome, with the development server and the emulators:

- the four templates at 390 and 1440 px, and Luxury also at 320, 768 and 1024 px, with no sideways scrolling;
- opening and closing dialogs with the keyboard and Back, and focus return (Modern and Luxury);
- a full booking made in the dialog and stored;
- draft not public, publish, restore, discard;
- unpublished business: 404 and noindex; the Studio and preview refused without sign-in;
- QR welcome, standalone booking page, page inside the native app shell, French business in euros.

Not checked: real iPhone and Android devices, Safari and Firefox, a screen reader, and the page running on
Cloud Run with real data.

One earlier integration run failed the existing password reset test "two requests at the same moment". It
passed on the next runs without any change; it is a timing issue that predates this work.

## Known limits

- The interface words on the website ("Book now", "Opening hours") are in English everywhere. Owners can
  rename section titles.
- Opening hours follow the country's habit (12 or 24 hours), but the existing time picker in the booking form
  still uses AM and PM on the separate `/book` page.
- Photos are served as uploaded (up to 2 MB each). Pages with many photos would load faster with resized
  copies.
- Team members have no photo in the existing data, so initials are shown.
- The standalone `/book` page keeps the InnovaCare header.

## Going back

Revert the merge commit and deploy Cloud Run and Hosting as usual. The old page returns as it was. The
`bizWebsites` documents are then unused and harmless; keeping them lets a later release find the owners'
designs. For one business, the owner can restore an earlier version or reset the template.

## Custom domains (documented only, switched off)

`CUSTOM_DOMAIN` exists in the capabilities and is refused for everyone. To offer it later:

1. The owner adds a domain and proves ownership with a DNS TXT record checked by the server.
2. Each domain is added to Firebase Hosting (which issues the certificate) or to a load balancer with managed
   certificates. Check the limit on domains per Hosting site first: it decides between the two.
3. A server-only `bizDomains/{host}` document gives the business. `proxy.js` would serve `/business/<slug>` for
   that host only, never the portal, the API or sign-in.
4. The canonical address moves to the custom domain, and `lib/canonical-host.js` must accept verified hosts.
5. Sessions stay on our own domain: cookies are never set on a customer's domain.

## Ideas for V2

Translated website words; resized photos; photos for team members; custom domains; hiding the footer mention on
a higher plan; a page of frequent questions; visit statistics per section.

## Running it locally

Start the emulators and set the variables as in [PHASE3-BUSINESS-BOOKING.md](PHASE3-BUSINESS-BOOKING.md),
adding `SERVICE_ACCESS_TOKEN=owner`, then:

```bash
node --import ./test/node-hooks.mjs test/seed-website-demo.mjs
npx next dev -p 3100
```

It creates `/business/maple-street-studio` (photos, team, reviews) and `/business/atelier-levain` (France, no
photo). The accounts are in the seed file and exist only in the emulator.
