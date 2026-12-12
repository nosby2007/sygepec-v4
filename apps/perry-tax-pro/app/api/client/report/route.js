import { getFirebaseSession } from "@/lib/auth";
import { BusinessError } from "@/lib/business-booking";
import { reportContent } from "@/lib/content-reports";
import { mutationGuard, privateHeaders } from "@/lib/security";

// Report a business page or a review. body: { businessId, slug, reviewId?, reason, details? }
export async function POST(req) {
  const blocked = mutationGuard(req);
  if (blocked) return blocked;
  const session = await getFirebaseSession();
  if (!session) return Response.json({ error: "Please sign in to send a report.", signedOut: true }, { status: 401, headers: privateHeaders });
  const input = await req.json().catch(() => ({}));
  try {
    return Response.json(await reportContent(session, input), { headers: privateHeaders });
  } catch (error) {
    if (error instanceof BusinessError) return Response.json({ error: error.message }, { status: error.status, headers: privateHeaders });
    return Response.json({ error: "The report could not be sent. Please try again." }, { status: 503, headers: privateHeaders });
  }
}
