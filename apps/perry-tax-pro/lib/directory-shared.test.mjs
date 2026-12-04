import { test } from "node:test";
import assert from "node:assert/strict";
import {
  categoryFaq, categoryForQuery, citySlug, directoryIndex, mergeEntries, parseListing, rankEntries, searchEntries, slugify,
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
