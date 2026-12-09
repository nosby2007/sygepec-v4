import "server-only";
import { appReturn } from "@/lib/app-mode";
import { getDocument, queryCollection, setDocument, TAX_TENANT } from "@/lib/firebase";
import {
  ACTIVE_SUBSCRIPTION, BUSINESS_PLANS, CHARGE_KINDS, SETTLED, chargeId, money, parseFee, paymentBlock, paymentDue,
} from "@/lib/billing";
import { serviceToken } from "@/lib/service-identity";
import {
  changeSubscriptionPlan, planProduct, createPaymentCheckout, createSubscriptionCheckout, getCheckoutSession, getSubscription,
  setCancelAtPeriodEnd, stripeConfigured, billingPortal, listInvoices, subscriptionCard,
} from "@/lib/stripe";
import { cleanText, safeId } from "@/lib/security";

//   taxCharges/{kind}_{refId}   the fee for one return and how it was settled
//   taxBilling/{uid}            a business workspace subscription
// Neither collection has security rules, so only the server (service identity) can read
// or write them; every function here checks the caller's session first.
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";

export class PaymentError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const strip = ({ id: _i, createTime: _c, updateTime: _u, ...data }) => data;

export async function getCharge(kind, refId) {
  const id = safeId(refId);
  if (!CHARGE_KINDS[kind] || !id) return null;
  return getDocument(`taxCharges/${chargeId(kind, id)}`, await serviceToken()).catch(() => null);
}

// The payment gate: the message that blocks this step, or null. Without the server
// identity no fee can have been set, so nothing is blocked.
export async function paymentGate(kind, refId, step) {
  const charge = await getCharge(kind, refId).catch(() => null);
  return paymentBlock(charge, step);
}

async function saveCharge(charge) {
  return setDocument(`taxCharges/${chargeId(charge.kind, charge.refId)}`, strip(charge), await serviceToken());
}

// What the charge is for, and who pays it, read with the server identity.
async function subject(kind, refId) {
  const token = await serviceToken();
  if (kind === "TAX_RETURN") {
    const row = await getDocument(`taxReturns/${refId}`, token).catch(() => null);
    if (!row || row.tenantId !== TAX_TENANT) return null;
    return { clientId: row.clientId, clientEmail: row.clientEmail || null, clientName: row.clientName || "", description: `Tax preparation, ${row.taxYear} return`, stage: row.status };
  }
  if (kind === "BUSINESS_RETURN") {
    const report = await getDocument(`taxBusinessYearEnd/${refId}`, token).catch(() => null);
    if (!report || report.tenantId !== TAX_TENANT) return null;
    const [user, ret] = await Promise.all([
      getDocument(`taxUsers/${report.clientId}`, token).catch(() => null),
      getDocument(`taxBusinessReturns/${refId}`, token).catch(() => null),
    ]);
    return { clientId: report.clientId, clientEmail: user?.email || null, clientName: user?.name || "", description: `Business tax return, ${report.taxYear}`, stage: ret?.status || "PREPARING" };
  }
  return null;
}

// True when the server identity works, so fees can be stored and read.
export async function paymentsReady() {
  return serviceToken().then(() => true, () => false);
}

// ---- Preparer --------------------------------------------------------------------------

export async function setFee(session, kind, rawRefId, input) {
  if (session?.role !== "PREPARER") throw new PaymentError("Preparer access required.", 403);
  const refId = safeId(rawRefId);
  const about = refId && CHARGE_KINDS[kind] ? await subject(kind, refId) : null;
  if (!about) throw new PaymentError("Return not found.", 404);
  const current = await getCharge(kind, refId);
  const now = new Date().toISOString();

  if (input.action === "fee") {
    if (["PAID", "REFUNDED"].includes(current?.status)) throw new PaymentError("This fee was already paid. Use a refund to return money.", 409);
    const fee = parseFee(input);
    if (fee.error) throw new PaymentError(fee.error);
    return saveCharge({
      ...(current ? strip(current) : { createdAt: now, status: "UNPAID" }),
      tenantId: TAX_TENANT, kind, refId, clientId: about.clientId, clientEmail: about.clientEmail, clientName: about.clientName,
      description: about.description, amountCents: fee.amountCents, timing: fee.timing,
      setBy: session.uid, setByName: session.name, updatedAt: now,
    });
  }
  if (!current) throw new PaymentError("Set the fee first.");
  if (input.action === "paid") {
    const method = { CASH: "Cash", CHECK: "Check", CARD_IN_OFFICE: "Card in office", OTHER: "Other" }[input.method];
    if (!method) throw new PaymentError("Choose how it was paid.");
    return saveCharge({ ...strip(current), status: "PAID", method, paidAt: now, note: cleanText(input.note, 200) || null, settledBy: session.uid, settledByName: session.name, updatedAt: now });
  }
  if (input.action === "waive") return saveCharge({ ...strip(current), status: "WAIVED", settledBy: session.uid, settledByName: session.name, note: cleanText(input.note, 200) || null, updatedAt: now });
  if (input.action === "reopen") {
    if (Number(current.refundedCents || 0) > 0 || current.status === "REFUNDED") throw new PaymentError("This fee has refunds on it, so it cannot be reopened.", 409);
    if (current.status === "PAID" && current.method === "Stripe") throw new PaymentError("Card payments go back through a refund, not here.", 409);
    return saveCharge({ ...strip(current), status: "UNPAID", method: null, paidAt: null, settledBy: null, settledByName: null, updatedAt: now });
  }
  throw new PaymentError("Unsupported action.");
}

export async function listClientCharges(uid) {
  const id = safeId(uid);
  if (!id) return [];
  const rows = await queryCollection("taxCharges", await serviceToken(), { filters: [["clientId", "EQUAL", id]], limit: 100 });
  return rows.filter((row) => row.tenantId === TAX_TENANT);
}

// ---- Client ----------------------------------------------------------------------------

async function ownCharge(session, kind, rawRefId) {
  const refId = safeId(rawRefId);
  const charge = refId ? await getCharge(kind, refId) : null;
  if (!charge || charge.clientId !== session?.uid) throw new PaymentError("Nothing to pay here.", 404);
  if (SETTLED.has(charge.status)) throw new PaymentError("This fee is already settled.", 409);
  return charge;
}

// Inside a native app, Stripe's browser page returns to a page with a button back to the app.
function checkoutReturns(cancelPath, app) {
  return {
    successUrl: `${SITE}/api/payments/confirm?session_id={CHECKOUT_SESSION_ID}${app ? `&app=${app}` : ""}`,
    cancelUrl: `${SITE}${app ? appReturn(app, "cancelled") : `${cancelPath}?payment=cancelled`}`,
  };
}

export async function startCheckout(session, kind, rawRefId, app = null) {
  if (!stripeConfigured()) throw new PaymentError("Online payment is not available yet. Please contact your preparer.", 409);
  const charge = await ownCharge(session, kind, rawRefId);
  const back = kind === "BUSINESS_RETURN" ? "/portal/business/plan" : "/portal";
  const checkout = await createPaymentCheckout({
    amountCents: charge.amountCents,
    description: charge.description,
    email: session.email,
    metadata: { kind, refId: charge.refId, clientId: session.uid, tenantId: TAX_TENANT },
    ...checkoutReturns(back, app),
  }).catch(() => { throw new PaymentError("The payment page could not be opened. Please try again.", 502); });
  await saveCharge({ ...strip(charge), lastCheckoutId: checkout.id, updatedAt: new Date().toISOString() });
  return { url: checkout.url };
}

export async function chooseRefundTransfer(session, kind, rawRefId) {
  const charge = await ownCharge(session, kind, rawRefId);
  if (kind !== "TAX_RETURN") throw new PaymentError("Paying from a refund is only offered for personal returns.");
  const now = new Date().toISOString();
  return saveCharge({ ...strip(charge), status: "REFUND_TRANSFER", refundTransferChosenAt: now, updatedAt: now });
}

// ---- Stripe confirmation (anyone may call it; Stripe's answer is the proof) ------------

export async function confirmCheckout(sessionId) {
  const id = String(sessionId || "");
  if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(id)) throw new PaymentError("Unknown payment.", 404);
  const checkout = await getCheckoutSession(id).catch(() => null);
  if (!checkout || checkout.metadata?.tenantId !== TAX_TENANT) throw new PaymentError("Unknown payment.", 404);

  if (checkout.mode === "subscription") {
    if (checkout.status !== "complete" || !checkout.subscription) return { kind: "BUSINESS_PLAN", paid: false };
    await syncBilling(checkout.metadata.clientId, String(checkout.subscription));
    return { kind: "BUSINESS_PLAN", paid: true };
  }

  const charge = await getCharge(checkout.metadata.kind, checkout.metadata.refId);
  if (!charge || charge.clientId !== checkout.metadata.clientId) throw new PaymentError("Unknown payment.", 404);
  const paid = checkout.payment_status === "paid" && checkout.amount_total === charge.amountCents && checkout.currency === "usd";
  if (paid && charge.status !== "PAID") {
    const now = new Date().toISOString();
    await saveCharge({ ...strip(charge), status: "PAID", method: "Stripe", paidAt: now, stripeSessionId: id, stripePaymentIntent: checkout.payment_intent || null, updatedAt: now });
  }
  return { kind: charge.kind, paid };
}

// ---- Business plans ---------------------------------------------------------------------

export async function getBilling(uid) {
  const id = safeId(uid);
  return id ? getDocument(`taxBilling/${id}`, await serviceToken()).catch(() => null) : null;
}

export async function syncBilling(uid, subscriptionId) {
  const id = safeId(uid);
  if (!id || !subscriptionId) return null;
  const sub = await getSubscription(subscriptionId);
  if (sub.metadata?.clientId !== id) throw new PaymentError("Subscription does not belong to this workspace.", 403);
  const plan = BUSINESS_PLANS[sub.metadata?.plan] ? sub.metadata.plan : null;
  const record = {
    tenantId: TAX_TENANT, clientId: id, plan, subscriptionId: sub.id, customerId: String(sub.customer || ""),
    status: sub.status, cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
    currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : (sub.items?.data?.[0]?.current_period_end ? new Date(sub.items.data[0].current_period_end * 1000).toISOString() : null),
    syncedAt: new Date().toISOString(),
  };
  await setDocument(`taxBilling/${id}`, record, await serviceToken());
  return record;
}

const businessOnly = (session) => {
  if (session?.role !== "CLIENT" || session.accountType !== "BUSINESS") throw new PaymentError("Business workspace access required.", 403);
};

// A plan bought in the iOS app is billed by Apple and changed only in the Apple Account.
const APPLE_BILLED = "Your plan is billed by Apple. Change or cancel it in your Apple Account subscriptions.";

export async function startSubscription(session, plan, app = null) {
  businessOnly(session);
  if (!stripeConfigured()) throw new PaymentError("Online payment is not available yet.", 409);
  const chosen = BUSINESS_PLANS[plan];
  if (!chosen) throw new PaymentError("Choose a plan.");
  const billing = await getBilling(session.uid);
  if (billing?.source === "apple" && ACTIVE_SUBSCRIPTION.has(billing.status)) throw new PaymentError(APPLE_BILLED, 409);
  if (billing?.subscriptionId && ACTIVE_SUBSCRIPTION.has(billing.status)) {
    // Already subscribed: switch the plan on the same subscription, prorated.
    const sub = await getSubscription(billing.subscriptionId);
    await changeSubscriptionPlan(sub, { plan, cents: chosen.cents, name: `InnovaBook Business ${chosen.name}` }).catch((error) => {
      console.error("Plan change failed", error.status || "", error.code || "", error.stripeMessage || error.message);
      throw new PaymentError("The plan could not be changed. Please try again.", 502);
    });
    await syncBilling(session.uid, sub.id);
    return { changed: true };
  }
  const product = await planProduct(plan, `InnovaBook Business ${chosen.name}`).catch(() => null);
  const checkout = await createSubscriptionCheckout({
    plan: chosen.name, product, cents: chosen.cents, email: session.email,
    metadata: { clientId: session.uid, plan, tenantId: TAX_TENANT },
    ...checkoutReturns("/portal/business/plan", app),
  }).catch(() => { throw new PaymentError("The payment page could not be opened. Please try again.", 502); });
  return { url: checkout.url };
}

export async function setSubscriptionCancel(session, cancel) {
  businessOnly(session);
  const billing = await getBilling(session.uid);
  if (billing?.source === "apple") throw new PaymentError(APPLE_BILLED, 409);
  if (!billing?.subscriptionId) throw new PaymentError("There is no subscription to change.", 404);
  await setCancelAtPeriodEnd(billing.subscriptionId, cancel).catch(() => { throw new PaymentError("The subscription could not be changed. Please try again.", 502); });
  return syncBilling(session.uid, billing.subscriptionId);
}

// ---- Subscription & billing screens -------------------------------------------------------

const iso = (seconds) => (seconds ? new Date(seconds * 1000).toISOString() : null);

// One subscription invoice as the billing screens show it. Only Stripe-hosted links.
export function invoiceView(inv) {
  const line = inv.lines?.data?.[0];
  const stripeUrl = (url) => (typeof url === "string" && /^https:\/\/(invoice|pay)\.stripe\.com\//.test(url) ? url : null);
  return {
    id: String(inv.id || ""),
    number: inv.number || null,
    status: inv.status, // draft | open | paid | uncollectible | void
    amountDue: Number(inv.amount_due || 0),
    amountPaid: Number(inv.amount_paid || 0),
    total: Number(inv.total ?? inv.amount_due ?? 0),
    tax: Number(inv.tax || 0),
    created: iso(inv.created),
    paidAt: iso(inv.status_transitions?.paid_at),
    dueDate: iso(inv.due_date),
    periodStart: iso(line?.period?.start || inv.period_start),
    periodEnd: iso(line?.period?.end || inv.period_end),
    description: line?.description || "InnovaBook Business subscription",
    hostedUrl: stripeUrl(inv.hosted_invoice_url),
    pdfUrl: inv.invoice_pdf && /^https:\/\//.test(inv.invoice_pdf) && /stripe\.com\//.test(inv.invoice_pdf) ? inv.invoice_pdf : null,
  };
}

// Everything the Subscription & billing screens show for a business workspace.
export async function billingOverview(session) {
  businessOnly(session);
  const billing = await getBilling(session.uid);
  const plan = billing?.plan && BUSINESS_PLANS[billing.plan] ? { key: billing.plan, ...BUSINESS_PLANS[billing.plan] } : null;
  if (!billing?.customerId || !stripeConfigured()) return { billing, plan, invoices: [], card: null };
  const [list, card] = await Promise.all([
    listInvoices(billing.customerId).catch(() => null),
    subscriptionCard(billing.subscriptionId, billing.customerId).catch(() => null),
  ]);
  const invoices = (list?.data || []).filter((inv) => inv.status !== "draft").map(invoiceView);
  return { billing, plan, invoices, card, invoicesFailed: list === null };
}

// Stripe's page to change the card on file (flow "card") or the billing details.
export async function openBillingPortal(session, flow, app = null) {
  businessOnly(session);
  if (!stripeConfigured()) throw new PaymentError("Online payment is not available yet.", 409);
  const billing = await getBilling(session.uid);
  if (!billing?.customerId) throw new PaymentError("Choose a plan first: your card is added when you subscribe.", 404);
  const returnUrl = `${SITE}${app ? appReturn(app, "billing") : "/m/business/billing"}`;
  const portal = await billingPortal({ customer: billing.customerId, returnUrl, flow: flow === "card" ? "card" : null }).catch((error) => {
    console.error("Billing portal failed", error.status || "", error.code || "", error.stripeMessage || error.message);
    throw new PaymentError("The secure billing page could not be opened. Please try again.", 502);
  });
  return { url: portal.url };
}

// For screens: the charge as the client may see it.
export function chargeView(charge, stage) {
  if (!charge) return null;
  return {
    kind: charge.kind, refId: charge.refId, amount: money(charge.amountCents), amountCents: charge.amountCents,
    timing: charge.timing, status: charge.status, method: charge.method || null, paidAt: charge.paidAt || null, refundedCents: Number(charge.refundedCents || 0),
    due: paymentDue(charge, stage), description: charge.description,
  };
}
