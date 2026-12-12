import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { cleanHex, defaultConfig, normalizeConfig, parseWebsiteConfig, sameConfig, sectionTitle, SECTION_IDS, TEMPLATE_IDS, TITLE_MAX, withTemplate } from "./website-config.js";
import { contrast, inkOn, PALETTES, readable, themeVars } from "./website-theme.js";
import { capabilityProblem, websiteCapabilities } from "./website-capabilities.js";
import { clockFor, localBusinessLd, openingHours, searchDescription, sectionHasContent, websiteView } from "./website-view.js";
import { photoSet, photoUrl } from "./photo-url.js";
import { featureForPath } from "./plans.js";

const parse = (extra) => parseWebsiteConfig({ ...defaultConfig(), ...extra });

describe("website config", () => {
  test("every template has valid defaults", () => {
    for (const id of TEMPLATE_IDS) {
      const { errors, config } = parseWebsiteConfig(defaultConfig(id));
      assert.deepEqual(errors, []);
      assert.deepEqual(config, defaultConfig(id));
      assert.deepEqual(config.sections.map((s) => s.id), SECTION_IDS);
    }
  });
  test("values outside the lists are refused, including inherited object keys", () => {
    for (const template of ["neon", "constructor", "__proto__", undefined, 3]) assert.match(parse({ template }).errors.join(), /template/);
    assert.match(parse({ theme: { font: "comic" } }).errors.join(), /font/);
    assert.match(parse({ theme: { button: "toString" } }).errors.join(), /button/);
    assert.match(parse({ theme: { nav: "mega" } }).errors.join(), /menu/);
    assert.match(parse({ sections: [{ id: "html" }] }).errors.join(), /Unknown section/);
    assert.match(parse({ sections: [{ id: "team" }, { id: "team" }] }).errors.join(), /twice/);
    assert.match(parse({ schemaVersion: 2 }).errors.join(), /another version/);
  });
  test("colors are #rrggbb or nothing: no CSS can get through", () => {
    assert.equal(cleanHex("#ABC"), "#aabbcc");
    assert.equal(cleanHex(" #1E63D6 "), "#1e63d6");
    for (const bad of ["red", "url(https://x)", "#12345", "#1e63d6;background:red", "var(--x)", "expression(1)"]) {
      assert.equal(cleanHex(bad), null);
      assert.match(parse({ theme: { primary: bad } }).errors.join(), /main color/);
    }
    assert.equal(parse({ theme: { primary: "", accent: null } }).errors.length, 0);
  });
  test("titles are short plain text, unknown keys are dropped", () => {
    const { config } = parse({ html: "<b>x</b>", script: "x", sections: [{ id: "team", title: ` <script>Hi\u0000 </script>${"x".repeat(200)}`, onClick: "x" }] });
    assert.ok(!/[<>\u0000]/.test(config.sections[0].title));
    assert.ok(config.sections[0].title.length <= TITLE_MAX);
    assert.deepEqual(Object.keys(config).sort(), ["schemaVersion", "sections", "template", "theme"]);
    assert.deepEqual(Object.keys(config.sections[0]).sort(), ["enabled", "id", "title"]);
  });
  test("order, hidden sections and titles are kept; missing sections come back at the end", () => {
    const { config } = parse({ sections: [{ id: "contact", enabled: false }, { id: "services", title: "Braids" }] });
    assert.deepEqual(config.sections.slice(0, 2), [{ id: "contact", enabled: false, title: "" }, { id: "services", enabled: true, title: "Braids" }]);
    assert.equal(config.sections.length, SECTION_IDS.length);
    assert.equal(sectionTitle(config.sections[1]), "Braids");
    assert.equal(sectionTitle(config.sections[0]), "Visit and contact");
  });
  test("a missing, damaged or newer document still gives a usable design", () => {
    for (const bad of [null, undefined, "x", [], { template: "gone", theme: "x", sections: "y" }, { schemaVersion: 99, template: "luxury", theme: { primary: "javascript:1" }, sections: [null, { id: "x" }, { id: "team", enabled: false }, { id: "team" }] }]) {
      const config = normalizeConfig(bad);
      assert.deepEqual(parseWebsiteConfig(config).errors, []);
    }
    assert.equal(normalizeConfig({ schemaVersion: 99, template: "luxury" }).template, "luxury");
  });
  test("changing template keeps colors and sections, and takes the template's own style", () => {
    const start = parse({ theme: { ...defaultConfig().theme, primary: "#112233" }, sections: [{ id: "team", enabled: false, title: "Crew" }] }).config;
    const next = withTemplate(start, "luxury");
    assert.equal(next.theme.primary, "#112233");
    assert.equal(next.theme.font, "cormorant");
    assert.deepEqual(next.sections, start.sections);
    assert.ok(!sameConfig(start, next));
    assert.ok(sameConfig(start, { ...start, extra: 1 }));
  });
});

describe("website theme", () => {
  test("template text is readable on its own backgrounds", () => {
    for (const [id, p] of Object.entries(PALETTES)) for (const bg of [p.bg, p.surface]) for (const ink of [p.text, p.muted]) assert.ok(contrast(ink, bg) >= 4.5, `${id} ${ink} on ${bg}: ${contrast(ink, bg)}`);
  });
  test("any color an owner picks stays readable, on buttons and as text", () => {
    const picks = ["#ffffff", "#000000", "#ffff00", "#ffc0cb", "#808080", "#00ff00", "#1e63d6", "#777777", "#d1ab6f"];
    for (const template of TEMPLATE_IDS) for (const primary of picks) {
      const config = { ...defaultConfig(template), theme: { ...defaultConfig(template).theme, primary, accent: primary } };
      const vars = themeVars(config);
      assert.ok(contrast(vars["--bw-primary"], vars["--bw-on-primary"]) >= 4.5, `${primary} button`);
      for (const key of ["--bw-primary-text", "--bw-accent-text"]) for (const bg of [PALETTES[template].bg, PALETTES[template].surface]) assert.ok(contrast(vars[key], bg) >= 4.5, `${template} ${primary} text ${vars[key]}`);
    }
  });
  test("a color that is already readable is not changed", () => {
    assert.equal(readable("#14436b", ["#ffffff", "#eef2f6"]), "#14436b");
    assert.equal(inkOn("#ffc531"), "#000000");
    assert.equal(inkOn("#14436b"), "#ffffff");
  });
});

describe("website capabilities", () => {
  const caps = (plan) => websiteCapabilities({ plan });
  test("every plan includes the Studio; what is not offered is off for everyone", () => {
    for (const plan of ["BASIC", "ADVANCED", "PREMIUM"]) {
      const c = caps(plan);
      assert.ok(c.STUDIO && c.TEMPLATES && c.THEME && c.SECTIONS && c.HISTORY);
      assert.equal(c.CUSTOM_DOMAIN, false);
      assert.equal(c.HIDE_BRANDING, false);
    }
    assert.equal(caps(null).STUDIO, false);
  });
  test("a part the plan lacks cannot change, but what is live stays", () => {
    const live = withTemplate(defaultConfig(), "luxury");
    const limited = { ...caps("BASIC"), TEMPLATES: false };
    assert.equal(capabilityProblem(limited, live, live), null);
    assert.match(capabilityProblem(limited, defaultConfig(), live), /Upgrade/);
    assert.match(capabilityProblem(caps(null), live, live), /Upgrade/);
  });
  test("the Studio page and API follow the public page feature", () => {
    assert.equal(featureForPath("/portal/business/website"), "PUBLIC_PAGE");
    assert.equal(featureForPath("/api/business/website"), "PUBLIC_PAGE");
  });
});

// ---- What a visitor sees ----------------------------------------------------------------

const week = { 1: [{ start: "09:00", end: "12:00" }, { start: "13:30", end: "18:00" }], 2: [{ start: "09:00", end: "17:00" }] };
const us = { businessId: "b1", slug: "acme", name: "Acme Salon", tagline: "Cuts", description: "A <b>salon</b>.", phone: "478-555-0100", email: "hi@acme.test", address: "12 Main St", city: "Perry", state: "GA", zip: "31069", website: "", logoPath: "biz/b1/public/l.png", coverPath: null, publicBooking: true, autoConfirm: false, booking: { timeZone: "America/New_York", weekly: week, country: "US", closedDates: [], vatTrn: "SECRET", geo: { lat: 1 } } };
const services = [{ id: "s1", name: "Haircut", description: "", priceCents: 4500, durationMinutes: 45, imagePath: null }];
const records = (profile, extra = {}) => ({ profile, services, staff: [], reviews: [], photos: [], ...extra });
const monday = new Date("2026-12-14T15:00:00Z");

describe("website view", () => {
  test("prices use the business's currency, and hours its country's clock", () => {
    assert.equal(websiteView(records(us), monday).services[0].price, "$45.00");
    const bf = { ...us, city: "Ouagadougou", state: "", zip: "", address: "", booking: { ...us.booking, country: "BF", timeZone: "Africa/Ouagadougou" } };
    const view = websiteView(records(bf, { services: [{ ...services[0], priceCents: 500000 }] }), monday);
    assert.match(view.services[0].price, /5,000$/);
    assert.ok(!view.services[0].price.includes("$"));
    assert.match(view.address, /Ouagadougou.*Burkina Faso/);
    assert.equal(view.hours.days[0].text, "09:00 – 12:00, 13:30 – 18:00");
    assert.equal(websiteView(records(us), monday).hours.days[0].text, "9:00 AM – 12:00 PM, 1:30 PM – 6:00 PM");
    assert.equal(clockFor("FR")("14:30"), "14:30");
  });
  test("the search description uses the tagline and the description, cut at a word", () => {
    assert.equal(searchDescription({ name: "Acme", tagline: "", description: "" }), "Book with Acme online.");
    assert.equal(searchDescription({ name: "Acme", tagline: "Cuts", description: "A salon." }), "Cuts. A salon.");
    const long = searchDescription({ name: "Acme", tagline: "Cuts", description: "gentle braids, ".repeat(30) });
    assert.ok(long.length > 120 && long.length <= 158, String(long.length));
    assert.match(long, /(gentle|braids)…$/);
  });
  test("photos are asked for at the size shown; other addresses stay as they are", () => {
    const src = "/api/public/media/biz/b1/public/a.jpg";
    assert.equal(photoUrl(src, 600), `/_next/image?url=${encodeURIComponent(src)}&w=640&q=75`);
    assert.match(photoUrl(src, 9999), /w=1920/);
    assert.match(photoSet(src), /w=640&q=75 640w/);
    assert.equal(photoUrl("blob:x", 600), "blob:x");
    assert.equal(photoUrl(null, 600), null);
    assert.equal(photoSet("data:image/png;base64,x"), undefined);
  });
  test("today follows the business's own time zone and closed dates", () => {
    assert.equal(openingHours(us, monday).days.find((d) => d.today).label, "Monday");
    // 03:00 UTC on Tuesday is still Monday evening in Georgia.
    assert.equal(openingHours(us, new Date("2026-12-15T03:00:00Z")).days.find((d) => d.today).label, "Monday");
    const closed = openingHours({ ...us, booking: { ...us.booking, closedDates: ["2026-12-14"] } }, monday).days.find((d) => d.today);
    assert.equal(closed.text, "Closed");
  });
  test("only public fields reach the browser", () => {
    const text = JSON.stringify(websiteView(records({ ...us, ownerUid: "uid-1", tenantId: "t" }), monday));
    for (const secret of ["SECRET", "uid-1", "ownerUid", "geo", "vat", "businessId", "tenantId"]) assert.ok(!text.includes(secret), secret);
  });
  test("empty fields are left out, sections without content are hidden", () => {
    const bare = { ...us, description: "", phone: "", email: "", address: "", city: "", state: "", zip: "", booking: { country: "FR" } };
    const view = websiteView(records(bare, { services: [] }), monday);
    assert.equal(view.address, "", "a country alone is not shown as an address");
    assert.equal(view.hours, null);
    assert.equal(view.bookable, false);
    for (const id of ["about", "gallery", "team", "reviews", "contact"]) assert.equal(sectionHasContent(id, view), false, id);
    assert.equal(sectionHasContent("services", view), true);
  });
  test("structured data: country, hours, offers, and never a rating", () => {
    const view = websiteView(records(us, { reviews: [{ id: "r", rating: 5, comment: "Great", displayName: "Ann", serviceName: "Haircut" }] }), monday);
    const ld = localBusinessLd(us, view, "https://innovacaresoftware.com");
    assert.equal(ld.url, "https://innovacaresoftware.com/business/acme");
    assert.deepEqual(ld.address, { "@type": "PostalAddress", streetAddress: "12 Main St", addressLocality: "Perry", addressRegion: "GA", postalCode: "31069", addressCountry: "US" });
    assert.equal(ld.openingHoursSpecification.length, 3);
    assert.deepEqual(ld.hasOfferCatalog.itemListElement[0].price, "45.00");
    assert.equal(ld.hasOfferCatalog.itemListElement[0].priceCurrency, "USD");
    assert.ok(!JSON.stringify(ld).includes("ating"));
    const dubai = { ...us, city: "Mussafah", state: "AZ", booking: { ...us.booking, country: "AE" } };
    assert.equal(localBusinessLd(dubai, websiteView(records(dubai), monday), "https://x.test").address.addressRegion, "Abu Dhabi");
  });
});
