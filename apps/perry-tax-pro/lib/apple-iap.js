import "server-only";
import { createHash, createPrivateKey, sign } from "node:crypto";
import { getDocument, setDocument, TAX_TENANT } from "@/lib/firebase";
import { serviceToken } from "@/lib/service-identity";
import { ACTIVE_SUBSCRIPTION } from "@/lib/billing";
import { safeId } from "@/lib/security";
import { PaymentError } from "@/lib/payments";
import { appleBillingRecord, bytesToUuid, jwsPayload, planForProduct } from "@/lib/apple-iap-shared";

// Apple In-App Purchase for InnovaBook Business plans, iOS business app only.
// Off unless IOS_IAP=on and the App Store Server API key is set:
//   APPLE_IAP_KEY_ID, APPLE_IAP_ISSUER_ID, APPLE_IAP_PRIVATE_KEY (the .p8, a secret)
//   APPLE_BUNDLE_ID (default com.innovabook.business)
// Nothing the phone sends is trusted: the app sends a transaction ID, and the subscription
// is read back from Apple's App Store Server API over TLS. App Store Server Notifications
// are handled the same way (their IDs only, then a fresh read from Apple).
//
//   taxAppleSubs/{originalTransactionId}  { uid }  which workspace an Apple subscription
//                                          belongs to (server-only, like taxBilling)

const BUNDLE_ID = () => process.env.APPLE_BUNDLE_ID || "com.innovabook.business";
const HOSTS = { Production: "https://api.storekit.itunes.apple.com", Sandbox: "https://api.storekit-sandbox.itunes.apple.com" };

export function iapEnabled() {
  return process.env.IOS_IAP === "on" && Boolean(process.env.APPLE_IAP_KEY_ID && process.env.APPLE_IAP_ISSUER_ID && process.env.APPLE_IAP_PRIVATE_KEY);
}

// The UUID Apple stores with each purchase (appAccountToken), so a transaction can only be
// claimed by the workspace that started it.
export function appAccountToken(uid) {
  return bytesToUuid(createHash("sha256").update(`innovabook-iap:${uid}`).digest());
}

const b64url = (value) => Buffer.from(value).toString("base64url");

// A short-lived ES256 token for the App Store Server API.
function apiToken(nowMs = Date.now()) {
  const header = { alg: "ES256", kid: process.env.APPLE_IAP_KEY_ID, typ: "JWT" };
  const iat = Math.floor(nowMs / 1000);
  const payload = { iss: process.env.APPLE_IAP_ISSUER_ID, iat, exp: iat + 20 * 60, aud: "appstoreconnect-v1", bid: BUNDLE_ID() };
  const data = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const key = createPrivateKey(String(process.env.APPLE_IAP_PRIVATE_KEY).replace(/\\n/g, "\n"));
  return `${data}.${sign("sha256", Buffer.from(data), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
}

// GET from the App Store Server API: production first, then the sandbox (TestFlight and
// review purchases live there). Returns { environment, body } or throws.
// A production refusal other than "not found" (Apple can answer 400 or 401 for a sandbox
// transaction) still tries the sandbox; only when neither knows it does the claim fail.
async function appleGet(path, fetcher = fetch) {
  const token = apiToken();
  let failed = false;
  for (const environment of ["Production", "Sandbox"]) {
    const res = await fetcher(`${HOSTS[environment]}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    if (res.ok) return { environment, body: await res.json() };
    const detail = await res.text().catch(() => "");
    console.warn(`Apple ${environment} ${res.status} ${detail.slice(0, 200)}`);
    if (res.status !== 404) failed = true;
  }
  if (failed) throw new PaymentError("Apple could not be reached. Please try again.", 502);
  throw new PaymentError("Apple does not know this purchase.", 404);
}

// The current state of the subscription a transaction belongs to.
export async function subscriptionState(transactionId, fetcher = fetch) {
  const id = String(transactionId || "");
  if (!/^\d{1,30}$/.test(id)) throw new PaymentError("Unknown purchase.", 400);
  const { environment, body } = await appleGet(`/inApps/v1/subscriptions/${id}`, fetcher);
  if (body.bundleId && body.bundleId !== BUNDLE_ID()) throw new PaymentError("This purchase is for another app.", 403);
  const entries = (body.data || []).flatMap((g) => g.lastTransactions || []);
  const states = entries.map((e) => ({ status: e.status, transaction: jwsPayload(e.signedTransactionInfo), renewal: jwsPayload(e.signedRenewalInfo) }));
  const state = states.find((s) => planForProduct(s.transaction?.productId)) || null;
  if (!state || state.transaction.bundleId !== BUNDLE_ID()) throw new PaymentError("This purchase is not an InnovaBook plan.", 400);
  return { environment, ...state };
}

const mapPath = (originalId) => `taxAppleSubs/${safeId(String(originalId)) || "none"}`;

// Writes the Apple subscription into taxBilling/{uid}, unless the workspace pays through
// Stripe (the website), which an Apple purchase must never overwrite.
async function saveAppleBilling(uid, state) {
  const token = await serviceToken();
  const current = await getDocument(`taxBilling/${uid}`, token).catch(() => null);
  if (current?.subscriptionId && current.source !== "apple" && ACTIVE_SUBSCRIPTION.has(current.status)) {
    throw new PaymentError("This workspace already has a plan billed on the website.", 409);
  }
  const record = appleBillingRecord({ uid, tenantId: TAX_TENANT, ...state, nowIso: new Date().toISOString() });
  await setDocument(`taxBilling/${uid}`, record, token);
  return record;
}

const businessOnly = (session) => {
  if (session?.role !== "CLIENT" || session.accountType !== "BUSINESS") throw new PaymentError("Business workspace access required.", 403);
};

// After a purchase or a restore in the app: claim the subscription for this workspace.
export async function claimAppleTransaction(session, transactionId) {
  businessOnly(session);
  if (!iapEnabled()) throw new PaymentError("Plans can't be bought in the app yet.", 409);
  const state = await subscriptionState(transactionId);
  const tx = state.transaction;
  if (!tx.appAccountToken || tx.appAccountToken.toLowerCase() !== appAccountToken(session.uid)) {
    throw new PaymentError("This purchase was made from another InnovaBook account.", 403);
  }
  const token = await serviceToken();
  const owner = await getDocument(mapPath(tx.originalTransactionId), token).catch(() => null);
  if (owner?.uid && owner.uid !== session.uid) throw new PaymentError("This purchase belongs to another InnovaBook account.", 403);
  if (!owner) await setDocument(mapPath(tx.originalTransactionId), { tenantId: TAX_TENANT, uid: session.uid, createdAt: new Date().toISOString() }, token);
  return saveAppleBilling(session.uid, state);
}

// App Store Server Notifications V2: { signedPayload }. Only the transaction ID is read
// from it; the subscription is then fetched from Apple. Returns what was done.
export async function handleAppleNotification(signedPayload) {
  if (!iapEnabled()) return "disabled";
  const note = jwsPayload(signedPayload);
  if (!note) return "unreadable";
  if (note.notificationType === "TEST") return "test";
  const tx = jwsPayload(note.data?.signedTransactionInfo);
  if (!tx?.originalTransactionId || note.data?.bundleId !== BUNDLE_ID()) return "ignored";
  const owner = await getDocument(mapPath(tx.originalTransactionId), await serviceToken()).catch(() => null);
  if (!owner?.uid) return "unknown"; // bought but never claimed: the app claims it on restore
  const state = await subscriptionState(tx.transactionId || tx.originalTransactionId);
  await saveAppleBilling(owner.uid, state);
  return "synced";
}
