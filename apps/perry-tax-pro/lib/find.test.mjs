import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FIND_CATEGORIES, belongsTo, buildDirectory, categoriesOf, citySlug, findCategory, findPage, findPaths,
  openingHours, pageCopy, schemaTypeOf, searchBusinesses,
} from "./find.js";

const biz = (over) => ({ businessId: over.slug, name: "", tagline: "", description: "", city: "Perry", state: "GA", industry: null, publicBooking: true, ...over });

const braids = biz({ slug: "glamour", name: "Glamour African Hair", tagline: "Knotless and box braids", industry: "BEAUTY" });
const nails = biz({ slug: "nails", name: "Pretty Nails", industry: "BEAUTY", city: "Warner Robins" });
const garage = biz({ slug: "garage", name: "Joe's Garage", industry: "AUTO", city: "Warner Robins" });
const care = biz({ slug: "care", name: "Gentle Hands", tagline: "In-home caregiver visits", industry: "WELLNESS" });
const unknown = biz({ slug: "legacy", name: "Braids by Ana", industry: null, city: "" });

test("categories are unique and well formed", () => {
  const slugs = FIND_CATEGORIES.map((c) => c.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const c of FIND_CATEGORIES) {
    assert.match(c.slug, /^[a-z0-9-]+$/);
    assert.ok(c.label && c.plural && c.one && c.schemaType && c.industries.length, c.slug);
  }
  assert.equal(findCategory("box-braids").label, "Box braids");
  assert.equal(findCategory("nope"), null);
});

test("a business joins a category from its own words and its industry", () => {
  assert.ok(belongsTo(braids, findCategory("box-braids")));
  assert.ok(belongsTo(braids, findCategory("hair-salons")));
  assert.ok(belongsTo(braids, findCategory("beauty")));
  assert.ok(!belongsTo(nails, findCategory("box-braids")), "no braid words");
  assert.ok(belongsTo(nails, findCategory("beauty")), "industry-only category");
  assert.ok(belongsTo(garage, findCategory("auto-repair")));
  assert.ok(!belongsTo(garage, findCategory("beauty")));
  assert.ok(belongsTo(care, findCategory("home-care")));
  // Without a known industry, keywords still place the business, industry-only categories do not.
  assert.ok(belongsTo(unknown, findCategory("box-braids")));
  assert.ok(!belongsTo(unknown, findCategory("beauty")));
  // A keyword matches at the start of a word: "local" is not "loc".
  assert.ok(!belongsTo(biz({ slug: "x", name: "Local Shop", industry: "BEAUTY" }), findCategory("box-braids")));
  // A keyword in the wrong industry does not count: a braided-rope store is not a salon.
  assert.ok(!belongsTo(biz({ slug: "y", name: "Braided Rugs", industry: "RETAIL" }), findCategory("box-braids")));
});

test("town slugs are stable and readable", () => {
  assert.equal(citySlug("Warner Robins", "ga"), "warner-robins-ga");
  assert.equal(citySlug("  Perry ", "GA"), "perry-ga");
  assert.equal(citySlug("Côte-Saint-Luc", "QC"), "cote-saint-luc-qc");
  assert.equal(citySlug("", ""), "");
});

test("only pages with providers exist", () => {
  const all = [braids, nails, garage, care, unknown];
  const dir = buildDirectory(all);
  assert.ok(!dir.some((c) => c.slug === "childcare"));
  const box = dir.find((c) => c.slug === "box-braids");
  assert.deepEqual(box.businesses.map((b) => b.slug), ["glamour", "legacy"]);
  assert.deepEqual(box.cities.map((t) => t.slug), ["perry-ga"], "a business without a town is on the category page only");
  const beauty = dir.find((c) => c.slug === "beauty");
  assert.deepEqual(beauty.cities.map((t) => t.name).sort(), ["Perry, GA", "Warner Robins, GA"]);

  assert.equal(findPage(all, "box-braids", "perry-ga").businesses.length, 1);
  assert.equal(findPage(all, "box-braids", "macon-ga"), null);
  assert.equal(findPage(all, "childcare"), null);
  assert.equal(findPage(all, "not-a-category"), null);

  const paths = findPaths(all);
  assert.ok(paths.includes("/find/box-braids/perry-ga"));
  assert.ok(paths.includes("/find/auto-repair/warner-robins-ga"));
  assert.ok(!paths.some((p) => p.includes("childcare")));
  assert.equal(new Set(paths).size, paths.length);
});

test("search finds a business by its category name, town or words", () => {
  const all = [braids, nails, garage, care];
  assert.deepEqual(searchBusinesses(all, "box braids").map((b) => b.slug), ["glamour"]);
  assert.deepEqual(searchBusinesses(all, "auto warner").map((b) => b.slug), ["garage"]);
  assert.deepEqual(searchBusinesses(all, "home care").map((b) => b.slug), ["care"]);
  assert.equal(searchBusinesses(all, "").length, 4);
});

test("structured data uses the most precise type and real hours only", () => {
  assert.equal(schemaTypeOf(braids), "HairSalon");
  assert.equal(schemaTypeOf(garage), "AutomotiveBusiness");
  assert.equal(schemaTypeOf(biz({ slug: "z", name: "Mystery", industry: null })), "LocalBusiness");
  const hours = openingHours({ 1: [{ start: "09:00", end: "17:00" }], 6: [{ start: "10:00", end: "14:00" }], 2: [{ start: "bad", end: "17:00" }] });
  assert.deepEqual(hours.map((h) => [h.dayOfWeek.split("/").pop(), h.opens, h.closes]), [["Monday", "09:00", "17:00"], ["Saturday", "10:00", "14:00"]]);
  assert.deepEqual(openingHours(null), []);
});

test("page copy states only counts and places", () => {
  const all = [braids, nails, garage, care, unknown];
  const one = pageCopy(findPage(all, "box-braids", "perry-ga"));
  assert.equal(one.title, "Box braids in Perry, GA");
  assert.match(one.intro, /^1 local box braid stylist in Perry, GA/);
  assert.ok(one.metaTitle.length <= 70 && one.description.length <= 160);
  const cat = pageCopy(findPage(all, "beauty"));
  assert.match(cat.intro, /^2 local beauty and nail businesses in Perry, GA and Warner Robins, GA, listed/);
  assert.doesNotMatch(`${one.intro} ${cat.intro}`, /best|top|#1|rated/i);
});
