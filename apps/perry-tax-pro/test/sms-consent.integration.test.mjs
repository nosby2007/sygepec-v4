// Text-message opt-in against the Firestore emulator. Twilio is replaced by a stub that keeps
// the messages; everything else goes to the emulators. Run through `npm run test:integration`.
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";

const PROJECT = process.env.GCLOUD_PROJECT || "demo-perry-tax";
Object.assign(process.env, {
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT,
  NEXT_PUBLIC_FIREBASE_API_KEY: "fake-api-key",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: `${PROJECT}.appspot.com`,
  SESSION_SECRET: "integration-test-secret-0123456789abcdef",
  SERVICE_ACCESS_TOKEN: "owner",
  TWILIO_ACCOUNT_SID: "AC00000000000000000000000000000000",
  TWILIO_API_KEY_SID: "SK00000000000000000000000000000000",
  TWILIO_API_KEY_SECRET: "test-secret",
  TWILIO_MESSAGING_SERVICE_SID: "MG00000000000000000000000000000000",
});

const texts = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith("https://api.twilio.com/")) {
    const form = new URLSearchParams(init.body);
    texts.push({ to: form.get("To"), body: form.get("Body") });
    return new Response(JSON.stringify({ sid: "SM1", status: "queued" }), { status: 201, headers: { "Content-Type": "application/json" } });
  }
  return realFetch(url, init);
};

let consent, notify, notifications, fb;
const profile = { businessId: "smsBiz1", name: "Sample Studio", email: "", phone: "(478) 555-0199" };

before(async () => {
  consent = await import("@/lib/sms-consent");
  notify = await import("@/lib/business-notify");
  notifications = await import("@/lib/notifications");
  fb = await import("@/lib/firebase");
});

describe("SMS consent", () => {
  test("scopes are checked and numbers are stored hashed", async () => {
    assert.ok(consent.smsScopeValid("tax") && consent.smsScopeValid("biz_abc123") && consent.smsScopeValid("owner_abc123"));
    assert.ok(!consent.smsScopeValid("biz_../x") && !consent.smsScopeValid("marketing") && !consent.smsScopeValid("biz_"));
    assert.equal(await consent.setSmsConsent("not a phone", "tax", true, { source: "test" }), false);
    assert.equal(await consent.hasSmsConsent("478-555-0101", "tax"), false);
    assert.equal(await consent.setSmsConsent("478-555-0101", "tax", true, { source: "test" }), true);
    assert.equal(await consent.hasSmsConsent("(478) 555-0101", "tax"), true, "any spelling of the same number");
    assert.equal(await consent.hasSmsConsent("478-555-0101", "biz_smsBiz1"), false, "consent is per sender");
    const rows = await fb.queryCollection("smsConsents", "owner", { filters: [["scope", "EQUAL", "tax"]] });
    assert.ok(rows.length >= 1);
    assert.ok(rows.every((r) => !JSON.stringify(r).includes("5550101")), "the full number is never stored");
    assert.equal(rows[0].phoneLast4, "0101");
  });

  test("a business texts a customer only after the customer opted in for that business", async () => {
    texts.length = 0;
    assert.equal(await notify.textForBusiness(profile, { to: "478-555-0102", body: "Your booking is confirmed." }), false);
    assert.equal(texts.length, 0);
    await consent.setSmsConsent("478-555-0102", "biz_smsBiz1", true, { source: "public-booking" });
    assert.equal(await notify.textForBusiness(profile, { to: "478-555-0102", body: "Your booking is confirmed." }), true);
    assert.deepEqual(texts, [{ to: "+14785550102", body: "Sample Studio: Your booking is confirmed. Reply STOP to opt out." }]);
    // Another business can't use that consent.
    assert.equal(await notify.textForBusiness({ ...profile, businessId: "smsBiz2" }, { to: "478-555-0102", body: "Hi" }), false);
  });

  test("owner alerts need the owner's own opt-in, and an opt-out stops them", async () => {
    texts.length = 0;
    const alert = { audience: "owner", to: profile.phone, body: "New booking." };
    assert.equal(await notify.textForBusiness(profile, alert), false);
    await consent.setSmsConsent(profile.phone, "owner_smsBiz1", true, { source: "profile", by: "smsBiz1" });
    assert.equal(await notify.textForBusiness(profile, alert), true);
    await consent.setSmsConsent(profile.phone, "owner_smsBiz1", false, { source: "profile", by: "smsBiz1" });
    assert.equal(await notify.textForBusiness(profile, alert), false);
    assert.equal(texts.length, 1);
    assert.equal(texts[0].body, "InnovaCare Business: New booking. Reply STOP to opt out.");
  });

  test("tax texts use the tax opt-in", async () => {
    texts.length = 0;
    assert.equal(await notifications.textClient({ to: "478-555-0103", text: "your return is ready." }), false);
    await consent.setSmsConsent("478-555-0103", "tax", true, { source: "register" });
    assert.equal(await notifications.textClient({ to: "478-555-0103", text: "your return is ready." }), true);
    assert.match(texts[0].body, /^InnovaCare Tax: your return is ready\. Reply STOP to opt out\.$/);
  });

  test("sendConsentedSms explains why it did not send", async () => {
    await assert.rejects(consent.sendConsentedSms({ to: "478-555-0104", body: "x", scope: "tax" }), (e) => e instanceof consent.SmsConsentError && /hasn't agreed/.test(e.message));
    await assert.rejects(consent.sendConsentedSms({ to: "12", body: "x", scope: "tax" }), /no valid mobile number/);
  });

  test("nobody can read or write consents directly", async () => {
    const token = (() => {
      const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
      const now = Math.floor(Date.now() / 1000);
      return `${b64({ alg: "none", typ: "JWT" })}.${b64({ iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: "smsEve", user_id: "smsEve", iat: now, exp: now + 3600, auth_time: now, firebase: { sign_in_provider: "password" } })}.`;
    })();
    await assert.rejects(fb.setDocument("smsConsents/abc_tax", { granted: true }, token));
    await assert.rejects(fb.queryCollection("smsConsents", token, {}));
  });
});