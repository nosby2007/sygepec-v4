import { audit } from "@/lib/audit";
import { handleAppleNotification } from "@/lib/apple-iap";
import { PaymentError } from "@/lib/payments";

// App Store Server Notifications V2 (renewals, cancellations, billing problems, refunds).
// The URL is set in App Store Connect › App Information. Only IDs are read from the
// payload; the subscription is fetched back from Apple (lib/apple-iap.js). Apple retries
// anything that is not a 2xx, so only a temporary failure answers 500.
export const dynamic = "force-dynamic";

const ok = (body) => Response.json(body, { headers: { "Cache-Control": "no-store" } });

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  try {
    const result = await handleAppleNotification(body.signedPayload);
    if (result === "synced") await audit(null, "SUBSCRIPTION_CHANGED", { target: "taxBilling", details: { source: "apple-notification" } });
    return ok({ received: true, result });
  } catch (error) {
    if (error instanceof PaymentError && error.status < 500) return ok({ received: true, result: "rejected" });
    console.error("Apple notification failed", error?.message || error);
    return Response.json({ error: "retry" }, { status: 500 });
  }
}
