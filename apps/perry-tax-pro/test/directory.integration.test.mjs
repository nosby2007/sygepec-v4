// Runs the real directory server code against the Firestore emulator with the deployed
// rules. Run through `npm run test:integration`.
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";

const PROJECT = process.env.GCLOUD_PROJECT || "demo-perry-tax";
Object.assign(process.env, {
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT,
  NEXT_PUBLIC_FIREBASE_API_KEY: "fake-api-key",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: `${PROJECT}.appspot.com`,
  SESSION_SECRET: "integration-test-secret-0123456789abcdef",
});

const T = "perry-tax-pro";
let dir, biz, fb;

function mockToken(uid) {
  const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "none", typ: "JWT" })}.${b64({ iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: uid, user_id: uid, iat: now, exp: now + 3600, auth_time: now, firebase: { sign_in_provider: "password" } })}.`;
}
const session = (uid, role, accountType = null) => ({ uid, id: uid, idToken: mockToken(uid), name: `User ${uid}`, email: `${uid}@example.test`, role, accountType });
const now = new Date().toISOString();
const seed = (path, data) => fb.setDocument(path, data, "owner");
const user = (uid, role, accountType = null) => ({ uid, name: `User ${uid}`, email: `${uid}@example.test`, phone: null, role, accountType, tenantId: T, createdAt: now, updatedAt: now });

const ADMIN = session("dirBoss", "PREPARER");
const PREP = session("dirPrep", "PREPARER");
const OWNER = session("dirOwner", "CLIENT", "BUSINESS");
const listing = (extra = {}) => ({ name: "Main Street Barbers", category: "barber", city: "Perry", state: "GA", phone: "478-555-0100", address: "1 Main St", hours: "Tue–Sat 9–6", ...extra });
const hours = { 1: [{ start: "09:00", end: "17:00" }] };

before(async () => {
  fb = await import("@/lib/firebase");
  dir = await import("@/lib/directory");
  biz = await import("@/lib/business-booking");
  await seed("taxUsers/dirBoss", user("dirBoss", "PREPARER"));
  await seed("taxSupportRoles/dirBoss", { tenantId: T, uid: "dirBoss", role: "PLATFORM_ADMIN" });
  await seed("taxUsers/dirPrep", user("dirPrep", "PREPARER"));
  await seed("taxUsers/dirOwner", user("dirOwner", "CLIENT", "BUSINESS"));
});

describe("directory listings", () => {
  test("the general admin adds a listing and the public page reads it", async () => {
    const { slug } = await dir.saveListing(ADMIN, null, listing());
    assert.equal(slug, "main-street-barbers-perry");
    const found = await dir.publicListing(slug);
    assert.equal(found.name, "Main Street Barbers");
    assert.equal(found.claimStatus, "UNCLAIMED");
    assert.equal(found.createdBy, "dirBoss");
    assert.ok((await dir.publicListings()).some((l) => l.slug === slug));
  });

  test("a second listing cannot take the same page address", async () => {
    await assert.rejects(dir.saveListing(ADMIN, null, listing()), /already uses that page address/);
  });

  test("editing keeps the claim fields; changing the address moves the page", async () => {
    await dir.saveListing(ADMIN, "main-street-barbers-perry", listing({ tagline: "Walk-ins welcome" }));
    assert.equal((await dir.publicListing("main-street-barbers-perry")).tagline, "Walk-ins welcome");
    await dir.saveListing(ADMIN, "main-street-barbers-perry", listing({ slug: "main-street-barbers" }));
    assert.equal(await dir.publicListing("main-street-barbers-perry"), null);
    assert.equal((await dir.publicListing("main-street-barbers")).claimStatus, "UNCLAIMED");
  });

  test("a hidden listing is not public, but the admin still sees it", async () => {
    await dir.saveListing(ADMIN, "main-street-barbers", listing({ slug: "main-street-barbers", status: "HIDDEN" }));
    assert.equal(await dir.publicListing("main-street-barbers"), null);
    assert.ok(!(await dir.publicListings()).some((l) => l.slug === "main-street-barbers"));
    assert.equal((await dir.getListing(ADMIN, "main-street-barbers")).status, "HIDDEN");
    assert.ok((await dir.listAllListings(ADMIN)).some((l) => l.slug === "main-street-barbers"));
  });

  test("other preparers, owners and visitors cannot write listings", async () => {
    await assert.rejects(dir.saveListing(PREP, null, listing({ name: "Prep Shop" })));
    await assert.rejects(dir.saveListing(OWNER, null, listing({ name: "Owner Shop" })));
    await assert.rejects(fb.setDocument("dirListings/anon-shop", { tenantId: T, slug: "anon-shop", name: "Anon", category: "barber", status: "PUBLISHED" }, null));
    await assert.rejects(dir.listAllListings(PREP));
  });

  test("the admin can remove a listing", async () => {
    await dir.deleteListing(ADMIN, "main-street-barbers");
    assert.equal(await dir.getListing(ADMIN, "main-street-barbers"), null);
  });
});

describe("business workspaces in the directory", () => {
  test("an owner's category is saved and the workspace is listed with it", async () => {
    await biz.saveProfile(OWNER, {
      name: "Perry Braids", slug: "perry-braids", tagline: "Knotless", description: "", category: "hair-braiding", city: "Perry", state: "GA",
      status: "PUBLISHED", publicBooking: false, autoConfirm: false,
      booking: { timeZone: "America/New_York", slotMinutes: 30, minNoticeHours: 1, horizonDays: 30, cancelCutoffHours: 24, maxReschedules: 2, weekly: hours, closedDates: [], capacity: 1, bufferMinutes: 0 },
    });
    await dir.saveListing(ADMIN, null, listing({ name: "Kathleen Cuts", city: "Kathleen" }));
    const entries = await dir.directoryEntries();
    const ws = entries.find((e) => e.name === "Perry Braids");
    assert.equal(ws.category, "hair-braiding");
    assert.equal(ws.citySlug, "perry-ga");
    assert.equal(ws.href, "/business/perry-braids");
    assert.equal(entries.find((e) => e.name === "Kathleen Cuts").href, "/business/directory/listing/kathleen-cuts-kathleen");
  });

  test("an unknown category is dropped by the app and refused by the rules", async () => {
    const saved = await biz.saveProfile(OWNER, { ...(await biz.getOwnProfile(OWNER)), category: "Casino" });
    assert.equal(saved.category, "");
    const current = await biz.getOwnProfile(OWNER);
    const { id, createTime, updateTime, ...doc } = current;
    await assert.rejects(fb.setDocument("bizProfiles/dirOwner", { ...doc, category: "Not A Slug!" }, OWNER.idToken));
  });
});
