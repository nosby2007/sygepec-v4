import "server-only";
import { getFirebaseSession } from "@/lib/auth";
import { subscriptionSummary } from "@/lib/billing";
import { getEntitlement } from "@/lib/entitlements";
import { billingOverview, paymentsReady } from "@/lib/payments";

// What every Subscription & billing screen needs. Never throws: a screen shows what it has.
export async function loadBilling() {
  const session = await getFirebaseSession();
  const [ready, ent] = await Promise.all([paymentsReady().catch(() => false), getEntitlement(session.uid).catch(() => null)]);
  const overview = ready ? await billingOverview(session).catch(() => null) : null;
  const summary = subscriptionSummary({ billing: overview?.billing, ent });
  return { session, ready, ent, summary, invoices: overview?.invoices || [], card: overview?.card || null, invoicesFailed: Boolean(overview?.invoicesFailed), hasCustomer: Boolean(overview?.billing?.customerId), source: overview?.billing?.source || (overview?.billing?.subscriptionId ? "stripe" : null) };
}

export const longDate = (iso) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
