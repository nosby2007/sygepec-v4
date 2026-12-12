// Runs the real Website Studio server code against the Firestore and Auth emulators, with the
// deployed rules: drafts stay private, each owner only reaches their own site, publishing and
// restoring work, and the existing booking runs from the same data. `npm run test:integration`.
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";

const PROJECT = process.env.GCLOUD_PROJECT || "demo-perry-tax";
Object.assign(process.env, {
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT,
  NEXT_PUBLIC_FIREBASE_API_KEY: "fake-api-key",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: `${PROJECT}.appspot.com`,
  SESSION_SECRET: "integration-test-secret-0123456789abcdef",
  SERVICE_ACCESS_TOKEN: "owner",
});

const T = "perry-tax-pro";
let fb, biz, site, cfg, data;

function mockToken(uid) {
  const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "none", typ: "JWT" })}.${b64({ iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: uid, user_id: uid, iat: now, exp: now + 3600, auth_time: now, firebase: { sign_in_provider: "password" } })}.`;
}
const owner = (uid) => ({ uid, id: uid, idToken: mockToken(uid), name: `Owner ${uid}`, email: `${uid}@example.test`, role: "CLIENT", accountType: "BUSINESS" });
const A = owner("webA");
const B = owner("webB");
const now = new Date().toISOString();
const hours = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [{ start: "09:00", end: "17:00" }]]));
const profile = (slug, extra = {}) => ({
  name: `Business ${slug}`, slug, tagline: "", description: "Real description.", phone: "+33612345678", email: "", city: "Paris", address: "1 rue X", zip: "75011",
  status: "PUBLISHED", publicBooking: true, autoConfirm: true,
  booking: { country: "FR", timeZone: "Europe/Paris", slotMinutes: 30, minNoticeHours: 1, horizonDays: 30, cancelCutoffHours: 24, maxReschedules: 2, weekly: hours, closedDates: [], capacity: 1, bufferMinutes: 0 },
  ...extra,
});

before(async () => {
  // Runs after the other files (package.json): one of them wipes the shared emulator when it starts.
  fb = await import("@/lib/firebase");
  biz = await import("@/lib/business-booking");
  site = await import("@/lib/website");
  cfg = await import("@/lib/website-config");
  data = await import("@/lib/website-data");
  for (const s of [A, B]) await fb.setDocument(`taxUsers/${s.uid}`, { uid: s.uid, name: s.name, email: s.email, phone: null, role: "CLIENT", accountType: "BUSINESS", tenantId: T, createdAt: now, updatedAt: now }, "owner");
});

describe("website studio", () => {
  test("a profile is needed first, and a business without a design gets the default one", async () => {
    await assert.rejects(site.saveDraft(A, { config: cfg.defaultConfig("luxury"), version: null }), /profile first/);
    await biz.saveProfile(A, profile("web-a"));
    await biz.saveProfile(B, profile("web-b"));
    assert.deepEqual(await site.publicWebsiteConfig("webA"), cfg.defaultConfig());
    const state = await site.getWebsite(A);
    assert.equal(state.everPublished, false);
    assert.equal(state.changed, false);
  });

  test("a draft is never public, and neither clients nor the owner can read the document directly", async () => {
    const saved = await site.saveDraft(A, { config: cfg.defaultConfig("luxury"), version: null });
    assert.equal(saved.draft.template, "luxury");
    assert.equal(saved.changed, true);
    assert.equal((await site.publicWebsiteConfig("webA")).template, "modern", "visitors still see the default");
    for (const token of [null, A.idToken, B.idToken]) assert.equal(await fb.getDocument("bizWebsites/webA", token).then(() => 200, (e) => e.status), 403);
    assert.equal(await fb.setDocument("bizWebsites/webA", { businessId: "webA" }, A.idToken).then(() => 200, (e) => e.status), 403);
  });

  test("publishing makes exactly the saved draft public, with time and author", async () => {
    const { version } = await site.getWebsite(A);
    const live = await site.publishWebsite(A, { version });
    assert.equal(live.changed, false);
    assert.equal(live.publishedByName, A.name);
    assert.ok(Date.parse(live.publishedAt));
    assert.equal(live.history.length, 1);
    assert.equal((await site.publicWebsiteConfig("webA")).template, "luxury");
    await assert.rejects(site.publishWebsite(A, { version: live.version }), /nothing new/);
  });

  test("one business's design never touches another's", async () => {
    assert.equal((await site.publicWebsiteConfig("webB")).template, "modern");
    const b = await site.getWebsite(B);
    assert.equal(b.everPublished, false);
    // B holds A's version and history ID: still only B's own document is ever used.
    const a = await site.getWebsite(A);
    await assert.rejects(site.saveDraft(B, { config: cfg.defaultConfig("creative"), version: a.version }), (e) => e.status === 409);
    await site.saveDraft(B, { config: cfg.defaultConfig("creative"), version: null, businessId: "webA" });
    await assert.rejects(site.restoreWebsite(B, { version: (await site.getWebsite(B)).version, historyId: a.history[0].id }), (e) => e.status === 404);
    assert.equal((await site.publicWebsiteConfig("webA")).template, "luxury");
    assert.equal((await site.getWebsite(A)).draft.template, "luxury");
    // A document whose owner does not match its ID is ignored.
    await fb.setDocument("bizWebsites/webC", { tenantId: T, businessId: "webA", published: cfg.defaultConfig("creative") }, "owner");
    assert.equal((await site.publicWebsiteConfig("webC")).template, "modern");
    assert.equal((await site.publicWebsiteConfig("../taxUsers/webA")).template, "modern");
  });

  test("an old tab cannot overwrite a newer change, and bad values are refused", async () => {
    const first = await site.getWebsite(A);
    await site.saveDraft(A, { config: { ...cfg.defaultConfig("corporate"), theme: { ...cfg.defaultConfig("corporate").theme, primary: "#883311" } }, version: first.version });
    await assert.rejects(site.saveDraft(A, { config: cfg.defaultConfig("modern"), version: first.version }), (e) => e.status === 409);
    await assert.rejects(site.publishWebsite(A, { version: first.version }), (e) => e.status === 409);
    const { version } = await site.getWebsite(A);
    await assert.rejects(site.saveDraft(A, { config: { template: "x" }, version }), /template/);
    await assert.rejects(site.saveDraft(A, { version }), /template/);
  });

  test("restore: back to the live design, or an earlier version into the draft only", async () => {
    let state = await site.getWebsite(A);
    state = await site.restoreWebsite(A, { version: state.version });
    assert.equal(state.draft.template, "luxury");
    assert.equal(state.changed, false);
    state = await site.saveDraft(A, { config: cfg.defaultConfig("creative"), version: state.version });
    state = await site.publishWebsite(A, { version: state.version });
    assert.deepEqual(state.history.map((h) => [h.revision, h.template]), [[2, "creative"], [1, "luxury"]]);
    state = await site.restoreWebsite(A, { version: state.version, historyId: state.history[1].id });
    assert.equal(state.draft.template, "luxury");
    assert.equal((await site.publicWebsiteConfig("webA")).template, "creative", "public only after Publish");
  });

  test("the history keeps the last 10 publications", async () => {
    let state = await site.getWebsite(A);
    for (let i = 0; i < 12; i++) {
      const config = cfg.defaultConfig(i % 2 ? "modern" : "corporate");
      state = await site.saveDraft(A, { config, version: state.version });
      state = await site.publishWebsite(A, { version: state.version });
    }
    assert.equal(state.history.length, site.HISTORY_MAX);
    assert.equal(state.history[0].revision, 14);
  });

  test("an unpublished business stays closed whatever its design", async () => {
    await biz.saveProfile(B, profile("web-b", { status: "DRAFT" }));
    let state = await site.getWebsite(B);
    state = await site.publishWebsite(B, { version: state.version });
    assert.equal(await biz.resolveBusiness("web-b"), null);
  });

  test("without a plan nothing can be changed; the site itself is closed by the existing rule", async () => {
    const C = owner("webExpired");
    await fb.setDocument("taxUsers/webExpired", { uid: C.uid, name: C.name, email: C.email, phone: null, role: "CLIENT", accountType: "BUSINESS", tenantId: T, createdAt: now, updatedAt: now }, "owner");
    await biz.saveProfile(C, profile("web-c"));
    // A plan that Stripe cancelled, on an account whose trial is long over.
    await fb.patchFields("taxUsers/webExpired", { createdAt: "2026-01-01T00:00:00.000Z" }, "owner");
    const ent = await (await import("@/lib/entitlements")).getEntitlement(C.uid);
    assert.equal(ent.active, false);
    await assert.rejects(site.saveDraft(C, { config: cfg.defaultConfig("luxury"), version: null }), (e) => e.status === 402);
    assert.equal(await biz.resolveBusiness("web-c"), null);
  });
});

describe("the website shows and books the business's own data", () => {
  test("a price changed in the catalog is the price on the site and in the booking", async () => {
    await fb.setDocument("taxBusinessServices/web-s1", { tenantId: T, ownerUid: "webA", name: "Coupe", priceCents: 4500, durationMinutes: 60, description: "", active: true, public: true, createdAt: now }, A.idToken, { createOnly: true });
    await fb.setDocument("taxBusinessServices/web-s2", { tenantId: T, ownerUid: "webA", name: "Privé", priceCents: 100, durationMinutes: 60, description: "", active: true, public: false, createdAt: now }, A.idToken, { createOnly: true });
    const view = async () => data.loadWebsiteView(await biz.resolveBusiness("web-a"));
    assert.deepEqual((await view()).services.map((s) => [s.name, s.price]), [["Coupe", "€45.00"]]);
    await biz.updateService(A, "web-s1", { price: "50" });
    const shown = await view();
    assert.equal(shown.services[0].price, "€50.00");

    const tz = await import("@/lib/timezone");
    const day = tz.addDays(tz.zonedParts(new Date(), "Europe/Paris").date, 3);
    const booked = await biz.createPublicBooking("web-a", { serviceId: shown.services[0].id, name: "Jeanne Invitée", email: "jeanne@example.test", start: tz.zonedTimeToUtc(day, "10:00", "Europe/Paris").toISOString() }, { ip: "10.9.0.1" });
    assert.equal(booked.status, "CONFIRMED");
    assert.equal((await biz.listOwnerBookings(A))[0].price_cents, 5000);
  });

  test("only featured reviews with the client's consent appear", async () => {
    const review = (id, featured, publishConsent) => fb.setDocument(`bizFeedback/${id}`, { tenantId: T, businessId: "webA", rating: 5, comment: id, displayName: "Ann", serviceName: "Coupe", featured, publishConsent, createdAt: now }, "owner");
    await Promise.all([review("shown", true, true), review("no-consent", true, false), review("not-featured", false, true)]);
    const view = await data.loadWebsiteView(await biz.resolveBusiness("web-a"));
    assert.deepEqual(view.reviews.map((r) => r.comment), ["shown"]);
  });
});
