// Runs the real claim, promotion and stats code against the Firestore emulator with the
// deployed rules. The emulator's "owner" token stands in for the server identity.
// Run through `npm run test:integration`.
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const PROJECT = process.env.GCLOUD_PROJECT || "demo-perry-tax";
const SECRET = "integration-test-secret-0123456789abcdef";
Object.assign(process.env, {
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT,
  NEXT_PUBLIC_FIREBASE_API_KEY: "fake-api-key",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: `${PROJECT}.appspot.com`,
  SESSION_SECRET: SECRET,
  SERVICE_ACCESS_TOKEN: "owner",
});

const T = "perry-tax-pro";
let dir, claims, promo, fb;

function mockToken(uid) {
  const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "none", typ: "JWT" })}.${b64({ iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: uid, user_id: uid, iat: now, exp: now + 3600, auth_time: now, firebase: { sign_in_provider: "password" } })}.`;
}
const session = (uid, role, accountType = null) => ({ uid, id: uid, idToken: mockToken(uid), name: `User ${uid}`, email: `${uid}@example.test`, role, accountType });
const now = new Date().toISOString();
const seed = (path, data) => fb.setDocument(path, data, "owner");
const user = (uid, role, accountType = null) => ({ uid, name: `User ${uid}`, email: `${uid}@example.test`, phone: null, role, accountType, tenantId: T, createdAt: now, updatedAt: now });

const ADMIN = session("clmBoss", "PREPARER");
const OWNER = session("clmOwner", "CLIENT", "BUSINESS");
const RIVAL = session("clmRival", "CLIENT", "BUSINESS");
const TAXCLIENT = session("clmTax", "CLIENT", "TAX");
const SLUG = "kathleen-fade-house-kathleen";
const hash = (id, code) => crypto.createHmac("sha256", SECRET).update(`dir-claim:${id}:${code}`).digest("hex");

before(async () => {
  fb = await import("@/lib/firebase");
  dir = await import("@/lib/directory");
  claims = await import("@/lib/directory-claims");
  promo = await import("@/lib/directory-promo");
  await seed("taxUsers/clmBoss", user("clmBoss", "PREPARER"));
  await seed("taxSupportRoles/clmBoss", { tenantId: T, uid: "clmBoss", role: "PLATFORM_ADMIN" });
  for (const u of [OWNER, RIVAL]) await seed(`taxUsers/${u.uid}`, user(u.uid, "CLIENT", "BUSINESS"));
  await dir.saveListing(ADMIN, null, { name: "Kathleen Fade House", category: "barber", city: "kathleen", state: "ga", phone: "478-555-0142", address: "9 Oak St" });
});

describe("claiming a listing", () => {
  test("only business accounts can claim, and the proof is checked", async () => {
    await assert.rejects(claims.startClaim(TAXCLIENT, SLUG, { method: "REVIEW", role: "Owner", evidence: "123" }), /business account/);
    await assert.rejects(claims.startClaim(OWNER, SLUG, { method: "REVIEW", role: "Owner" }), /registration or license/);
    // No SMS provider in tests: the code method is refused with a way out.
    await assert.rejects(claims.startClaim(OWNER, SLUG, { method: "SMS", role: "Owner" }), /verification by document/);
  });

  test("a wrong code counts a try; the right code approves and links the listing", async () => {
    const id = `${SLUG}__${OWNER.uid}`;
    await seed(`dirClaims/${id}`, {
      tenantId: T, listingSlug: SLUG, listingName: "Kathleen Fade House", claimantUid: OWNER.uid, claimantName: "Owner", claimantEmail: "o@example.test",
      method: "SMS", role: "Owner", evidence: "", note: "", status: "CODE_SENT", codeHash: hash(id, "123456"), codeExpiresAt: new Date(Date.now() + 600_000).toISOString(),
      attempts: 0, sentTo: "•••0142", createdAt: now, updatedAt: now, decidedBy: null, decidedAt: null, decisionNote: "",
    });
    await assert.rejects(claims.verifyClaimCode(OWNER, SLUG, "000000"), /not right. 4 tries left/);
    assert.equal((await claims.myClaim(OWNER, SLUG)).attempts, 1);
    assert.equal((await claims.myClaim(OWNER, SLUG)).codeHash, undefined, "the code hash never leaves the server");
    assert.deepEqual(await claims.verifyClaimCode(OWNER, SLUG, "123456"), { ok: true, status: "APPROVED" });
    const l = await dir.publicListing(SLUG);
    assert.equal(l.claimStatus, "CLAIMED");
    assert.equal(l.linkedBusinessId, OWNER.uid);
    assert.equal(l.claimedVia, "SMS");
    assert.equal((await promo.promotionFor(`b_${OWNER.uid}`)).verified, true);
    assert.deepEqual((await claims.ownedListings(OWNER)).map((x) => x.slug), [SLUG]);
    await assert.rejects(claims.startClaim(RIVAL, SLUG, { method: "REVIEW", role: "Owner", evidence: "999" }), /already been claimed/);
  });

  test("an expired code or too many tries needs a new code", async () => {
    const slug = "expired-code-shop-perry";
    await dir.saveListing(ADMIN, null, { name: "Expired Code Shop", category: "nails", city: "Perry", phone: "478-555-0150" });
    const id = `${slug}__${RIVAL.uid}`;
    const base = { tenantId: T, listingSlug: slug, listingName: "Expired Code Shop", claimantUid: RIVAL.uid, method: "SMS", role: "Owner", status: "CODE_SENT", codeHash: hash(id, "111111"), createdAt: now, updatedAt: now };
    await seed(`dirClaims/${id}`, { ...base, attempts: 0, codeExpiresAt: new Date(Date.now() - 1000).toISOString() });
    await assert.rejects(claims.verifyClaimCode(RIVAL, slug, "111111"), /expired/);
    await seed(`dirClaims/${id}`, { ...base, attempts: 5, codeExpiresAt: new Date(Date.now() + 600_000).toISOString() });
    await assert.rejects(claims.verifyClaimCode(RIVAL, slug, "111111"), /Too many wrong codes/);
  });

  test("a proof claim waits for the admin, who rejects with a note or approves", async () => {
    const slug = "byron-lash-studio-byron";
    await dir.saveListing(ADMIN, null, { name: "Byron Lash Studio", category: "lashes-brows", city: "Byron", phone: "478-555-0160" });
    assert.deepEqual(await claims.startClaim(RIVAL, slug, { method: "REVIEW", role: "Manager", evidence: "GA 21012345" }), { id: `${slug}__${RIVAL.uid}`, status: "PENDING" });
    assert.deepEqual(await claims.startClaim(OWNER, slug, { method: "REVIEW", role: "Owner", evidence: "GA 21099999" }), { id: `${slug}__${OWNER.uid}`, status: "PENDING" });
    const queue = await claims.listClaims();
    assert.ok(queue.filter((c) => c.listingSlug === slug).every((c) => c.status === "PENDING"));
    await assert.rejects(claims.decideClaim(ADMIN, `${slug}__${RIVAL.uid}`, "reject", ""), /Say why/);
    await claims.decideClaim(ADMIN, `${slug}__${RIVAL.uid}`, "reject", "The registration number belongs to another business.");
    assert.equal((await claims.myClaim(RIVAL, slug)).status, "REJECTED");
    await claims.decideClaim(ADMIN, `${slug}__${OWNER.uid}`, "approve", "");
    const l = await dir.publicListing(slug);
    assert.equal(l.claimStatus, "CLAIMED");
    assert.equal(l.claimedVia, "REVIEW");
    assert.equal(l.linkedBusinessId, OWNER.uid);
  });

  test("the admin can release a claim with their own token (rules allow the claim fields)", async () => {
    await dir.releaseClaim(ADMIN, "byron-lash-studio-byron");
    const l = await dir.publicListing("byron-lash-studio-byron");
    assert.equal(l.claimStatus, "UNCLAIMED");
    assert.equal(l.linkedBusinessId, null);
    assert.equal(l.claimedAt, null);
    // Saving the listing afterwards keeps working with the new keys.
    await dir.saveListing(ADMIN, SLUG, { name: "Kathleen Fade House", category: "barber", city: "Kathleen", state: "GA", phone: "478-555-0142", tagline: "Fades" });
    assert.equal((await dir.publicListing(SLUG)).claimStatus, "CLAIMED");
  });

  test("nobody can write claim fields or claims directly", async () => {
    await assert.rejects(fb.setDocument(`dirClaims/x__${OWNER.uid}`, { tenantId: T, status: "APPROVED" }, OWNER.idToken));
    await assert.rejects(fb.getDocument(`dirClaims/${SLUG}__${OWNER.uid}`, OWNER.idToken));
    const l = await dir.publicListing("expired-code-shop-perry");
    const { id: _i, updateTime: _u, ...data } = l;
    await assert.rejects(fb.setDocument("dirListings/expired-code-shop-perry", { ...data, claimStatus: "CLAIMED", linkedBusinessId: RIVAL.uid, updatedBy: RIVAL.uid }, RIVAL.idToken));
  });
});

describe("promotion and stats", () => {
  test("featured and verified flags show as badges without reordering", async () => {
    await promo.savePromotion(ADMIN, "l_expired-code-shop-perry", { featured: true, featuredUntil: "2099-01-01", verified: false });
    await assert.rejects(promo.savePromotion(ADMIN, "l_../bad", { featured: true }), /Unknown/);
    const entries = await dir.directoryEntries();
    const e = entries.find((x) => x.key === "l_expired-code-shop-perry");
    assert.equal(e.featured, true);
    assert.equal(e.isNew, true);
    assert.equal(entries.find((x) => x.key === `l_${SLUG}`).verified, true);
    assert.equal(entries.find((x) => x.key === `l_${SLUG}`).city, "Kathleen");
  });

  test("events count per month, several counters per document", async () => {
    await promo.recordEvent(`l_${SLUG}`, "views");
    await promo.recordEvent(`l_${SLUG}`, "views");
    await promo.recordEvent(`l_${SLUG}`, "call");
    await promo.recordEvent(`l_${SLUG}`, "bogus");
    const m = new Date().toISOString().slice(0, 7).replace("-", "");
    const stats = await promo.statsFor([`l_${SLUG}`], [m]);
    assert.deepEqual(stats[m], { views: 2, call: 1, directions: 0, website: 0, book: 0 });
    assert.equal(await promo.publicEntryExists(`l_${SLUG}`), true);
    assert.equal(await promo.publicEntryExists("l_does-not-exist"), false);
  });

  test("collections are saved by slug and shown only when live", async () => {
    await promo.saveCollection(ADMIN, null, { title: "Fresh cuts for the holidays", categories: ["barber"], status: "PUBLISHED", startsOn: "2020-01-01" });
    await assert.rejects(promo.saveCollection(ADMIN, null, { title: "Fresh cuts for the holidays", categories: ["barber"] }), /taken/);
    await promo.saveCollection(ADMIN, null, { title: "Next summer", categories: ["nails"], status: "PUBLISHED", startsOn: "2099-06-01" });
    const live = (await promo.activeCollections()).map((c) => c.slug);
    assert.ok(live.includes("fresh-cuts-for-the-holidays"));
    assert.ok(!live.includes("next-summer"));
    await promo.saveCollection(ADMIN, "next-summer", { title: "Next summer", slug: "summer-nails", categories: ["nails"], status: "DRAFT" });
    assert.equal(await promo.getCollection("next-summer"), null);
    assert.equal((await promo.getCollection("summer-nails")).status, "DRAFT");
    await promo.deleteCollection("summer-nails");
    assert.equal(await promo.getCollection("summer-nails"), null);
  });
});