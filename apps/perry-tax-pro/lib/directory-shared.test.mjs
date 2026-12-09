import { test } from "node:test";
import assert from "node:assert/strict";
import {
  categoryFaq, categoryForQuery, entryScore, orderForQuery, citySlug, cityLabel, collectionActive, collectionEntries, directoryIndex, displayCity, featuredActive, isNewEntry,
  lastMonthKey, listingEntry, mergeEntries, monthKey, parseClaim, parseCollection, parseListing, profileEntry, promoKeyValid, rankEntries, searchEntries, slugify, withBadges,
} from "./directory-shared.js";

const profile = (over = {}) => ({ businessId: "u1", name: "Glamour Braids", slug: "glamour", tagline: "Knotless and boho", category: "hair-braiding", city: "Perry", state: "GA", publicBooking: true, ...over });
const listing = (over = {}) => ({ id: "l1", name: "Main Street Barbers", slug: "main-street-barbers-perry", category: "barber", city: "Perry", state: "GA", phone: "478-555-0100", ...over });

test("city and listing slugs", () => {
  assert.equal(citySlug("Warner Robins", "GA"), "warner-robins-ga");
  assert.equal(citySlug("Perry", ""), "perry");
  assert.equal(citySlug("", "GA"), "");
  assert.equal(slugify("Café & Nails — Perry!"), "cafe-and-nails-perry");
});

test("a free-text search points to the right category", () => {
  assert.equal(categoryForQuery("knotless braids"), "hair-braiding");
  assert.equal(categoryForQuery("best barber near me"), "barber");
  assert.equal(categoryForQuery("tax preparer"), "tax-accounting");
  assert.equal(categoryForQuery("bridal makeup"), "makeup");
  assert.equal(categoryForQuery("zz"), null);
});

test("search needs every word and honours city and category filters", () => {
  const entries = mergeEntries([profile(), profile({ businessId: "u2", name: "Robins Locs", slug: "robins", city: "Warner Robins", tagline: "" })], [listing()]);
  assert.deepEqual(searchEntries(entries, { q: "braids perry" }).map((e) => e.name), ["Glamour Braids"]);
  assert.deepEqual(searchEntries(entries, { q: "braid" }).map((e) => e.name).sort(), ["Glamour Braids", "Robins Locs"]);
  assert.deepEqual(searchEntries(entries, { city: "warner-robins-ga" }).map((e) => e.name), ["Robins Locs"]);
  assert.deepEqual(searchEntries(entries, { category: "barber" }).map((e) => e.name), ["Main Street Barbers"]);
});

test("booking businesses rank first, unclaimed listings last", () => {
  const ranked = rankEntries(mergeEntries([profile({ name: "Zed", publicBooking: false }), profile({ businessId: "u2", name: "Yan" })], [listing({ name: "Abe" })]));
  assert.deepEqual(ranked.map((e) => e.name), ["Yan", "Zed", "Abe"]);
});

test("the score rewards reviews, recent bookings and a complete page, not one lucky review", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");
  const old = "2025-01-01T00:00:00Z";
  const a = profileEntry(profile({ businessId: "a", name: "A", createdAt: old }));
  const b = profileEntry(profile({ businessId: "b", name: "B", createdAt: old }));
  const c = profileEntry(profile({ businessId: "c", name: "C", createdAt: old }));
  const ranked = rankEntries([a, b, c], {
    b_a: { reviews: 1, rating: 5 },
    b_b: { reviews: 30, rating: 4.8, bookings90: 40 },
    b_c: { reviews: 0, bookings90: 0 },
  }, now);
  assert.deepEqual(ranked.map((e) => e.name), ["B", "A", "C"]);
  assert.ok(ranked.every((e) => e.score >= 0 && e.score <= 100));
  // Fewer, worse reviews never beat more, better ones.
  assert.ok(entryScore(a, { reviews: 10, rating: 3 }, now) < entryScore(a, { reviews: 10, rating: 4.9 }, now));
  // A new business gets a fading boost.
  const fresh = profileEntry(profile({ createdAt: "2026-12-07T12:00:00Z" }));
  assert.ok(entryScore(fresh, {}, now) > entryScore(c, {}, now));
  // Taking bookings online beats an unclaimed listing with the same facts.
  assert.ok(entryScore(c, {}, now) > entryScore(listingEntry(listing({ createdAt: old })), {}, now));
});

test("a search that names a type lists that type first", () => {
  const entries = mergeEntries([profile({ name: "Glam" })], [listing({ name: "Barbers" })]);
  assert.deepEqual(orderForQuery(entries, "barber near me").map((e) => e.name), ["Barbers", "Glam"]);
  assert.deepEqual(orderForQuery(entries, "").map((e) => e.name), entries.map((e) => e.name));
});

test("a claimed listing is shown once, as the business workspace", () => {
  const entries = mergeEntries([profile()], [listing({ linkedBusinessId: "u1" }), listing({ id: "l2", slug: "other-listing" })]);
  assert.equal(entries.length, 2);
  assert.equal(entries.filter((e) => e.kind === "listing").length, 1);
  assert.equal(entries.find((e) => e.kind === "listing").href, "/business/directory/listing/other-listing");
});

test("the index only holds cities and categories that have entries, home city first", () => {
  const idx = directoryIndex(mergeEntries([profile({ city: "Macon" }), profile({ businessId: "u2", city: "Macon" })], [listing()]));
  assert.deepEqual(idx.cities.map((c) => [c.slug, c.count]), [["perry-ga", 1], ["macon-ga", 2]]);
  assert.deepEqual(idx.categories.map((c) => c.slug), ["hair-braiding", "barber"]);
  assert.deepEqual(idx.pairs.find((p) => p.city === "macon-ga"), { city: "macon-ga", category: "hair-braiding", count: 2 });
});

test("listings keep only valid public facts", () => {
  const ok = parseListing({ name: "  Main Street Barbers ", category: "barber", city: "Perry", phone: "(478) 555-0100", website: "mainstreet.example.com", zip: "31069" });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.listing.slug, "main-street-barbers-perry");
  assert.equal(ok.listing.state, "GA");
  assert.equal(ok.listing.website, "https://mainstreet.example.com/");
  assert.equal(ok.listing.status, "PUBLISHED");
  const bad = parseListing({ name: "x", category: "casino", city: "", phone: "123", website: "javascript:alert(1)", zip: "abc", state: "Georgia" });
  assert.equal(bad.errors.length, 7);
  assert.equal(parseListing({ name: "Ok Name", category: "nails", city: "Perry", status: "HIDDEN" }).listing.status, "HIDDEN");
});

test("FAQ answers come only from counts and names", () => {
  const entries = mergeEntries([profile()], [listing({ category: "hair-braiding" })]);
  const faq = categoryFaq("hair-braiding", "Perry, GA", entries);
  assert.equal(faq.length, 3);
  assert.match(faq[0].a, /^2 businesses are listed in Perry, GA/);
  assert.match(faq[1].a, /Glamour Braids/);
  assert.deepEqual(categoryFaq("nope", "Perry", entries), []);
});

test("city names are shown in title case unless typed in mixed case", () => {
  assert.equal(displayCity("perry"), "Perry");
  assert.equal(displayCity("WARNER ROBINS"), "Warner Robins");
  assert.equal(displayCity("fort valley"), "Fort Valley");
  assert.equal(displayCity("McDonough"), "McDonough");
  assert.equal(cityLabel("perry", "ga"), "Perry, GA");
  const e = profileEntry(profile({ city: "perry", state: "ga" }));
  assert.equal(e.city, "Perry");
  assert.equal(e.citySlug, "perry-ga");
  const idx = directoryIndex([e]);
  assert.equal(idx.cities[0].city, "Perry");
});

test("claims: method, role and proof", () => {
  assert.deepEqual(parseClaim({ method: "SMS", role: "Owner" }).errors, []);
  assert.match(parseClaim({ method: "REVIEW", role: "Owner" }).errors.join(" "), /registration or license/);
  assert.deepEqual(parseClaim({ method: "REVIEW", role: "Manager", evidence: "21012345" }).errors, []);
  assert.equal(parseClaim({ method: "FAX", role: "King" }).errors.length, 2);
});

test("badges: featured until a date, verified, new", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  assert.equal(featuredActive({ featured: true, featuredUntil: null }, now), true);
  assert.equal(featuredActive({ featured: true, featuredUntil: "2026-12-01T23:59:59.000Z" }, now), false);
  assert.equal(featuredActive({ featured: false }, now), false);
  assert.equal(isNewEntry("2026-11-20T00:00:00Z", now), true);
  assert.equal(isNewEntry("2026-10-01T00:00:00Z", now), false);
  assert.equal(isNewEntry(null, now), false);
  const entries = [profileEntry(profile({ createdAt: "2026-11-25T00:00:00Z" })), listingEntry(listing({ claimStatus: "CLAIMED" })), listingEntry(listing({ slug: "other-shop-perry", id: "l2" }))];
  const [b, claimed, plain] = withBadges(entries, { b_u1: { featured: true, verified: true } }, now);
  assert.deepEqual([b.featured, b.verified, b.isNew], [true, true, true]);
  assert.deepEqual([claimed.featured, claimed.verified], [false, true]);
  assert.deepEqual([plain.featured, plain.verified, plain.isNew], [false, false, false]);
  // Featured never changes the regular order.
  assert.deepEqual(rankEntries(entries).map((x) => x.key), withBadges(rankEntries(entries), { "l_other-shop-perry": { featured: true } }, now).map((x) => x.key));
  assert.ok(promoKeyValid("b_u1") && promoKeyValid("l_main-street-barbers-perry"));
  assert.ok(!promoKeyValid("b_../x") && !promoKeyValid("x_1") && !promoKeyValid("l_A"));
  assert.equal(monthKey(now), "202612");
  assert.equal(lastMonthKey(Date.parse("2026-01-10T00:00:00Z")), "202512");
});

test("seasonal collections", () => {
  const { errors, collection } = parseCollection({ title: "Back-to-school braids", categories: ["hair-braiding", "nope"], citySlug: "perry-ga", startsOn: "2026-07-15", endsOn: "2026-08-31", status: "PUBLISHED" });
  assert.deepEqual(errors, []);
  assert.equal(collection.slug, "back-to-school-braids");
  assert.deepEqual(collection.categories, ["hair-braiding"]);
  assert.equal(collectionActive(collection, "2026-08-01"), true);
  assert.equal(collectionActive(collection, "2026-09-01"), false);
  assert.equal(collectionActive({ ...collection, status: "DRAFT" }, "2026-08-01"), false);
  assert.match(parseCollection({ title: "X", categories: [], startsOn: "2026-09-01", endsOn: "2026-08-01" }).errors.join(" "), /title.*category.*before/s);
  const entries = [profileEntry(profile()), profileEntry(profile({ businessId: "u2", city: "Macon", slug: "m" })), listingEntry(listing())];
  assert.deepEqual(collectionEntries(collection, entries).map((e) => e.id), ["u1"]);
});