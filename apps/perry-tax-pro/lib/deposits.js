import "server-only";
import { getPayout } from "@/lib/connect";
import { commitWrites, deleteWrite, getDocument, queryCollection, replaceWrite, setDocument, TAX_TENANT } from "@/lib/firebase";
import { serviceToken } from "@/lib/service-identity";
import { call } from "@/lib/stripe";
import { clampPercent } from "@/lib/tax-reserve";
import { currencyOf, stripeAmount } from "@/lib/regions";

// Booking deposits. A business can ask clients to pay part of the price when they book
// (taxPayouts/{uid}.depositPercent, set under Plan & payments). The client pays on the
// business's own Stripe account, like an invoice, so the money goes straight to its bank.
//
//   bizDeposits/{bookingId}  server-only: amount, Stripe session, DUE | PAID | RELEASED
//
// The booking is saved first so the time is held, and the business and client hear
// about it only once the deposit is paid. An unpaid deposit lets the time go again after
// the payment page expires (Stripe's minimum is 30 minutes).
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";
const PAY_WINDOW_MS = 30 * 60_000;
const MIN_CENTS = 100;

// 0 (no deposit) or 10–100 percent of the price.
export function depositPercentOf(value) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 10 && n <= 100 ? n : 0;
}

// Cents to ask for, or 0 when no deposit applies: none set, a free service, or a
// business that can't take cards yet.
export function depositCents(percent, priceCents, chargesEnabled) {
  const p = depositPercentOf(percent);
  if (!chargesEnabled || !p || !Number.isSafeInteger(priceCents) || priceCents <= 0) return 0;
  return Math.min(priceCents, Math.max(MIN_CENTS, Math.round((priceCents * p) / 100)));
}

export async function depositPlan(businessId, priceCents) {
  const payout = await getPayout(businessId).catch(() => null);
  const cents = depositCents(payout?.depositPercent, priceCents, payout?.chargesEnabled && payout?.stripeAccountId);
  return cents ? { cents, percent: depositPercentOf(payout.depositPercent), required: payout.depositRequired === true, payout } : null;
}

// The payment page for a booking just saved. app: "client" when booked in the app, so
// the page Stripe returns to offers a way back into it.
export async function startDeposit({ bookingId, booking, profile, plan, manageUrl, app = null }) {
  const acct = plan.payout.stripeAccountId;
  const expiresAt = Math.floor((Date.now() + PAY_WINDOW_MS) / 1000) + 60;
  const description = `Deposit: ${booking.serviceName}`;
  const inApp = app ? `&app=${app}` : "";
  const checkout = await call("POST", "/checkout/sessions", {
    mode: "payment",
    customer_email: booking.customerEmail || undefined,
    line_items: [{ quantity: 1, price_data: { currency: currencyOf(profile).toLowerCase(), unit_amount: stripeAmount(plan.cents, currencyOf(profile)), product_data: { name: `${profile.name}: ${description}` } } }],
    metadata: { tenantId: TAX_TENANT, kind: "BOOKING_DEPOSIT", bookingId, ownerUid: booking.businessId },
    payment_intent_data: { description: `${profile.name}: ${description} (${booking.customerName})` },
    expires_at: expiresAt,
    success_url: `${SITE}/pay/thanks?session_id={CHECKOUT_SESSION_ID}&acct=${acct}${inApp}`,
    cancel_url: `${SITE}/pay/thanks?cancelled=1&deposit=1${profile.slug ? `&b=${profile.slug}` : ""}${inApp}`,
  }, fetch, acct);
  const token = await serviceToken();
  const now = new Date().toISOString();
  await Promise.all([
    setDocument(`taxBizPayments/${checkout.id}`, {
      tenantId: TAX_TENANT, kind: "BOOKING_DEPOSIT", clientId: booking.businessId, bookingId, invoiceId: null,
      customerName: booking.customerName, description, amountCents: plan.cents, currency: currencyOf(profile),
      setAsidePercent: clampPercent(plan.payout.defaultPercent), status: "OPEN", stripeAccountId: acct, createdAt: now,
    }, token),
    setDocument(`bizDeposits/${bookingId}`, {
      tenantId: TAX_TENANT, businessId: booking.businessId, bookingId, amountCents: plan.cents, priceCents: booking.priceCents,
      status: "DUE", sessionId: checkout.id, stripeAccountId: acct, manageUrl: manageUrl || null,
      expiresAt: new Date(expiresAt * 1000).toISOString(), createdAt: now,
    }, token),
  ]);
  return { url: checkout.url, cents: plan.cents };
}

// The deposit was paid (read back from Stripe by the caller): record it and tell both
// sides about the booking. Returns the booking so the caller can show it.
export async function depositPaid(bookingId, token) {
  const deposit = await getDocument(`bizDeposits/${bookingId}`, token).catch(() => null);
  if (!deposit || deposit.status === "PAID") return deposit;
  await setDocument(`bizDeposits/${bookingId}`, { ...strip(deposit), status: "PAID", paidAt: new Date().toISOString() }, token);
  const [booking, profile] = await Promise.all([
    getDocument(`bizBookings/${bookingId}`, token).catch(() => null),
    getDocument(`bizProfiles/${deposit.businessId}`, token).catch(() => null),
  ]);
  if (booking && profile && booking.status !== "CANCELLED") {
    const { notifyCustomer, notifyOwner } = await import("@/lib/business-notify");
    await Promise.all([
      notifyCustomer("NEW", booking, profile, { manageUrl: deposit.manageUrl }),
      notifyOwner("NEW", booking, profile),
    ]).catch(() => null);
  }
  return { ...deposit, status: "PAID" };
}

// A cancelled booking gives its paid deposit back: when the business cancels, or when
// the client cancels before the business's cut-off (later cancellations can't be made
// online). The idempotency key means a retry never refunds twice. Best-effort: a failure
// is logged and the business can still refund from its Stripe dashboard.
export async function refundDeposit(bookingId) {
  const token = await serviceToken().catch(() => null);
  const deposit = token ? await getDocument(`bizDeposits/${bookingId}`, token).catch(() => null) : null;
  if (!deposit || deposit.status !== "PAID") return null;
  const payment = await getDocument(`taxBizPayments/${deposit.sessionId}`, token).catch(() => null);
  if (!payment?.stripePaymentIntent) return null;
  try {
    await call("POST", "/refunds", { payment_intent: payment.stripePaymentIntent, reason: "requested_by_customer", metadata: { kind: "BOOKING_DEPOSIT", bookingId } },
      fetch, deposit.stripeAccountId, `deposit-refund-${bookingId}`);
  } catch (error) {
    console.error("Deposit refund failed", error.status || "", error.code || "", error.stripeMessage || error.message);
    return null;
  }
  const now = new Date();
  await setDocument(`bizDeposits/${bookingId}`, { ...strip(deposit), status: "REFUNDED", refundedAt: now.toISOString() }, token);
  // Kept in the books as an expense, so income stays right for taxes.
  await setDocument(`taxBusinessEntries/refund_${bookingId.slice(0, 60)}`, {
    tenantId: TAX_TENANT, clientId: deposit.businessId, taxYear: now.getUTCFullYear(), kind: "expense", category: "Refunds",
    amountCents: deposit.amountCents, date: now.toISOString().slice(0, 10), description: "Booking deposit refunded", createdAt: now.toISOString(),
  }, token, { createOnly: true }).catch(() => null);
  return { refundedCents: deposit.amountCents };
}

// The client chose to pay everything at the visit (optional deposit): kept so the owner
// sees it on the booking. Nothing is charged.
export async function depositSkipped({ bookingId, booking, plan }) {
  await setDocument(`bizDeposits/${bookingId}`, {
    tenantId: TAX_TENANT, businessId: booking.businessId, bookingId, amountCents: plan.cents, priceCents: booking.priceCents,
    status: "SKIPPED", createdAt: new Date().toISOString(),
  }, await serviceToken());
}

// One business's deposits by booking id, for the owner's calendar. The caller has
// already checked that the session is this business.
export async function depositsOfBusiness(businessId) {
  const token = await serviceToken();
  const rows = await queryCollection("bizDeposits", token, { filters: [["businessId", "EQUAL", businessId]], limit: 1000 });
  return Object.fromEntries(rows.map((d) => [d.bookingId, { cents: d.amountCents, status: d.status }]));
}

// Frees the times held by deposits nobody paid. Called before showing or taking a time
// for this business, so a held time comes back without waiting for a scheduled job.
export async function releaseUnpaid(businessId, nowMs = Date.now()) {
  const token = await serviceToken().catch(() => null);
  if (!token) return 0;
  const due = await queryCollection("bizDeposits", token, {
    filters: [["businessId", "EQUAL", businessId], ["status", "EQUAL", "DUE"]], limit: 50,
  }).catch(() => []);
  let released = 0;
  for (const d of due.filter((x) => Date.parse(x.expiresAt) < nowMs)) {
    const session = await call("GET", `/checkout/sessions/${encodeURIComponent(d.sessionId)}`, null, fetch, d.stripeAccountId).catch(() => null);
    if (session?.payment_status === "paid") {
      await depositPaid(d.bookingId, token);
      continue;
    }
    if (session && session.status === "open") continue;
    const booking = await getDocument(`bizBookings/${d.bookingId}`, token).catch(() => null);
    const writes = [];
    if (booking && ["REQUESTED", "CONFIRMED"].includes(booking.status)) {
      const { id: _i, createTime: _c, updateTime, ...base } = booking;
      writes.push(
        replaceWrite(`bizBookings/${d.bookingId}`, { ...base, status: "CANCELLED", slotIds: [], cancelledBy: "SYSTEM", cancelReason: "Deposit not paid", updatedAt: new Date(nowMs).toISOString() }, updateTime),
        ...(booking.slotIds || []).map((slotId) => deleteWrite(`bizSlots/${slotId}`)),
      );
    }
    if (writes.length) await commitWrites(writes, token).catch(() => null);
    await setDocument(`bizDeposits/${d.bookingId}`, { ...strip(d), status: "RELEASED", releasedAt: new Date(nowMs).toISOString() }, token).catch(() => null);
    released++;
  }
  return released;
}

const strip = ({ id: _i, createTime: _c, updateTime: _u, ...data }) => data;
