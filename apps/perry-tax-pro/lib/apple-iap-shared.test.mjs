import { test } from "node:test";
import assert from "node:assert/strict";
import { APPLE_PRODUCTS, appleBillingRecord, bytesToUuid, jwsPayload, planForProduct } from "./apple-iap-shared.js";
import { entitlement } from "./plans.js";

const jws = (payload) => `e30.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.sig`;
const NOW = Date.parse("2026-12-20T12:00:00Z");
const base = { uid: "u1", tenantId: "t", environment: "Sandbox", nowIso: "2026-12-20T12:00:00.000Z" };
const tx = (over = {}) => ({ productId: APPLE_PRODUCTS.ADVANCED, originalTransactionId: "1000", expiresDate: Date.parse("2027-01-10T00:00:00Z"), ...over });

test("each Apple product maps to one plan, unknown products to none", () => {
  assert.equal(planForProduct(APPLE_PRODUCTS.BASIC), "BASIC");
  assert.equal(planForProduct(APPLE_PRODUCTS.PREMIUM), "PREMIUM");
  assert.equal(planForProduct("com.other.app.monthly"), null);
});

test("JWS payloads are read, junk is not", () => {
  assert.deepEqual(jwsPayload(jws({ a: 1 })), { a: 1 });
  assert.equal(jwsPayload("nope"), null);
  assert.equal(jwsPayload(undefined), null);
  assert.equal(jwsPayload("a.%%%.c"), null);
});

test("Apple statuses become taxBilling statuses the entitlement reads", () => {
  const active = appleBillingRecord({ ...base, status: 1, transaction: tx(), renewal: { autoRenewStatus: 1 } });
  assert.equal(active.status, "active");
  assert.equal(active.plan, "ADVANCED");
  assert.equal(active.source, "apple");
  assert.equal(active.cancelAtPeriodEnd, false);
  assert.equal(active.currentPeriodEnd, "2027-01-10T00:00:00.000Z");
  assert.equal(appleBillingRecord({ ...base, status: 1, transaction: tx(), renewal: { autoRenewStatus: 0 } }).cancelAtPeriodEnd, true, "auto-renew off = ends");
  assert.equal(appleBillingRecord({ ...base, status: 3, transaction: tx() }).status, "past_due", "billing retry");
  assert.equal(appleBillingRecord({ ...base, status: 4, transaction: tx() }).status, "past_due", "grace period");
  assert.equal(appleBillingRecord({ ...base, status: 2, transaction: tx() }).status, "canceled");
  assert.equal(appleBillingRecord({ ...base, status: 1, transaction: tx({ revocationDate: 1 }) }).status, "canceled", "refunded");
});

test("an Apple plan counts until a few days after its period, then lapses without word from Apple", () => {
  const rec = appleBillingRecord({ ...base, status: 1, transaction: tx(), renewal: { autoRenewStatus: 1 } });
  assert.equal(entitlement({ billing: rec, nowMs: NOW }).plan, "ADVANCED");
  assert.equal(entitlement({ billing: rec, nowMs: Date.parse("2027-01-12T00:00:00Z") }).plan, "ADVANCED", "inside the grace days");
  assert.equal(entitlement({ billing: rec, nowMs: Date.parse("2027-01-20T00:00:00Z"), createdAt: "2026-01-01T00:00:00Z" }).active, false);
  assert.equal(entitlement({ billing: { plan: "BASIC", status: "active" }, nowMs: Date.parse("2030-01-01T00:00:00Z") }).plan, "BASIC", "Stripe plans are unchanged");
});

test("appAccountToken bytes form a version-4 UUID", () => {
  const id = bytesToUuid(new Uint8Array(32).fill(255));
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
