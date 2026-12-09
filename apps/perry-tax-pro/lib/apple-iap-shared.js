// InnovaBook Business plans sold through Apple In-App Purchase (iOS business app only).
// Shared by the server and the screens, so nothing here may import server-only modules.
// Switched off until IOS_IAP=on and the App Store Server API key are set (lib/apple-iap.js).

// One auto-renewable subscription group in App Store Connect, one product per plan.
export const APPLE_PRODUCTS = {
  BASIC: "com.innovabook.business.basic.monthly",
  ADVANCED: "com.innovabook.business.advanced.monthly",
  PREMIUM: "com.innovabook.business.premium.monthly",
};
export const planForProduct = (productId) => Object.keys(APPLE_PRODUCTS).find((k) => APPLE_PRODUCTS[k] === productId) || null;

// Where an Apple subscriber stops or changes the plan: their Apple Account, not us.
export const APPLE_MANAGE_URL = "https://apps.apple.com/account/subscriptions";

// The payload of an App Store JWS (header.payload.signature), or null. Only used on data
// fetched from Apple's own API over TLS, or to read IDs that are then fetched from Apple.
export function jwsPayload(jws) {
  const part = typeof jws === "string" ? jws.split(".")[1] : null;
  if (!part) return null;
  try {
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const text = typeof Buffer !== "undefined" ? Buffer.from(base64, "base64").toString("utf8") : decodeURIComponent(escape(atob(base64)));
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// App Store subscription status (1 active, 2 expired, 3 billing retry, 4 grace period,
// 5 revoked) in the taxBilling vocabulary the entitlement already reads.
const STATUS = { 1: "active", 2: "canceled", 3: "past_due", 4: "past_due", 5: "canceled" };

// The taxBilling/{uid} record for an Apple subscription. transaction and renewal are the
// decoded JWS payloads from the App Store Server API.
export function appleBillingRecord({ uid, tenantId, status, transaction, renewal, environment, nowIso }) {
  const revoked = Boolean(transaction?.revocationDate);
  return {
    tenantId, clientId: uid, source: "apple",
    plan: planForProduct(transaction?.productId),
    status: revoked ? "canceled" : STATUS[status] || "canceled",
    cancelAtPeriodEnd: renewal ? Number(renewal.autoRenewStatus) === 0 : false,
    currentPeriodEnd: transaction?.expiresDate ? new Date(Number(transaction.expiresDate)).toISOString() : null,
    appleOriginalTransactionId: String(transaction?.originalTransactionId || ""),
    appleProductId: String(transaction?.productId || ""),
    appleEnvironment: environment || transaction?.environment || null,
    syncedAt: nowIso,
  };
}

// A UUID string from 16 bytes (version 4 and variant bits set), for appAccountToken.
export function bytesToUuid(bytes) {
  const b = Array.from(bytes.slice(0, 16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = b.map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
