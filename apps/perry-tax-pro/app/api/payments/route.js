import { audit } from "@/lib/audit";
import { appMode, getFirebaseSession, iosApp } from "@/lib/auth";
import {
  PaymentError, chooseRefundTransfer, openBillingPortal, setFee, setSubscriptionCancel, startCheckout, startSubscription,
} from "@/lib/payments";
import { ConnectError, invoicePayLink, payoutDashboard, setDeposit, setServiceRate, setTaxRates, startConnect } from "@/lib/connect";
import { ServiceIdentityError } from "@/lib/service-identity";
import { mutationGuard, privateHeaders } from "@/lib/security";
import { mayEditCase } from "@/lib/staff";

// body: { action, kind?, refId?, ... }
//   preparer: fee | paid | waive | reopen
//   client:   checkout | refund
//   business: plan | cancelPlan | resumePlan | connect | payouts | taxRates | invoiceLink
const ACTIONS = {
  fee: (s, b) => setFee(s, b.kind, b.refId, b),
  paid: (s, b) => setFee(s, b.kind, b.refId, b),
  waive: (s, b) => setFee(s, b.kind, b.refId, b),
  reopen: (s, b) => setFee(s, b.kind, b.refId, b),
  checkout: (s, b, app) => startCheckout(s, b.kind, b.refId, app),
  refund: (s, b) => chooseRefundTransfer(s, b.kind, b.refId),
  plan: (s, b, app) => startSubscription(s, String(b.plan || ""), app),
  cancelPlan: (s) => setSubscriptionCancel(s, true),
  resumePlan: (s) => setSubscriptionCancel(s, false),
  billingPortal: (s, b, app) => openBillingPortal(s, b.flow, app),
  connect: (s, b, app) => startConnect(s, app),
  payouts: (s) => payoutDashboard(s),
  taxRates: (s, b) => setTaxRates(s, b),
  invoiceLink: (s, b) => invoicePayLink(s, b.invoiceId, b.serviceId),
  serviceRate: (s, b) => setServiceRate(s, b.serviceId, b.percent),
  deposit: (s, b) => setDeposit(s, b.percent, b.required),
};

export async function POST(req) {
  const blocked = mutationGuard(req);
  if (blocked) return blocked;
  const session = await getFirebaseSession();
  if (!session) return Response.json({ error: "Please log in again." }, { status: 401, headers: privateHeaders });
  const body = await req.json().catch(() => ({}));
  const run = ACTIONS[body.action];
  if (!run) return Response.json({ error: "Unsupported action." }, { status: 400, headers: privateHeaders });
  // No plan, card or billing-portal step from the iOS apps (App Review 3.1, lib/app-mode.js).
  if (["plan", "resumePlan", "billingPortal"].includes(body.action) && await iosApp()) {
    return Response.json({ error: "Plans are bought and changed on the InnovaBook website." }, { status: 403, headers: privateHeaders });
  }
  if (["fee", "paid", "waive", "reopen"].includes(body.action) && session.role === "PREPARER" && !await mayEditCase(session, body.kind, body.refId)) {
    return Response.json({ error: "Only the assigned preparer or the general admin can change this fee." }, { status: 403, headers: privateHeaders });
  }
  try {
    const result = await run(session, body, await appMode());
    if (["fee", "paid", "waive", "reopen"].includes(body.action)) await audit(session, "FEE_CHANGED", { target: `${body.kind}/${body.refId}`, details: { action: body.action, amount: body.amount ?? "", timing: body.timing ?? "", method: body.method ?? "", note: body.note ?? "" } });
    return Response.json({ ok: true, url: result?.url || null, changed: Boolean(result?.changed), expiresAt: result?.expiresAt || null }, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof PaymentError || error instanceof ConnectError) return Response.json({ error: error.message }, { status: error.status, headers: privateHeaders });
    if (error instanceof ServiceIdentityError) return Response.json({ error: "Payments are not switched on yet." }, { status: 503, headers: privateHeaders });
    return Response.json({ error: "The payment could not be processed. Please try again." }, { status: 503, headers: privateHeaders });
  }
}
