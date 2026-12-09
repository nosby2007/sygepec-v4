import { audit } from "@/lib/audit";
import { getFirebaseSession, iosApp } from "@/lib/auth";
import { claimAppleTransaction, iapEnabled } from "@/lib/apple-iap";
import { PaymentError } from "@/lib/payments";
import { mutationGuard, privateHeaders } from "@/lib/security";

// POST { transactionId } from the iOS business app after a purchase or a restore: the
// subscription is read back from Apple and recorded for this workspace (lib/apple-iap.js).
export async function POST(req) {
  const blocked = mutationGuard(req);
  if (blocked) return blocked;
  const session = await getFirebaseSession();
  if (!session) return Response.json({ error: "Please log in again." }, { status: 401, headers: privateHeaders });
  if (!iapEnabled() || !await iosApp()) return Response.json({ error: "Plans can't be bought in the app yet." }, { status: 409, headers: privateHeaders });
  const body = await req.json().catch(() => ({}));
  try {
    const record = await claimAppleTransaction(session, body.transactionId);
    await audit(session, "SUBSCRIPTION_CHANGED", { target: `taxBilling/${session.uid}`, details: { source: "apple", plan: record.plan || "", status: record.status } });
    return Response.json({ ok: true, plan: record.plan, status: record.status }, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof PaymentError) return Response.json({ error: error.message }, { status: error.status, headers: privateHeaders });
    console.error("Apple purchase claim failed", error?.message || error);
    return Response.json({ error: "The purchase could not be checked with Apple. Please try again." }, { status: 503, headers: privateHeaders });
  }
}
