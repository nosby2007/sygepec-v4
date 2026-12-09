import { getFirebaseSession } from "@/lib/auth";
import { BusinessError } from "@/lib/business-booking";
import { assistant, coachReply, concierge, handoff } from "@/lib/innovai";
import { mutationGuard, privateHeaders } from "@/lib/security";
import { SupportError } from "@/lib/support-rules";

// POST { mode: "assistant"|"handoff"|"coach"|"concierge", message, history? }
//   assistant  the chat bubble: support, finding times, writing help (anyone)
//   handoff    the signed-in person asks for a member of our team (opens a support ticket)
//   coach      the signed-in business owner (about their own business only)
//   concierge  anyone; signed-out visitors are limited by IP
export async function POST(req) {
  const blocked = mutationGuard(req);
  if (blocked) return blocked;
  const input = await req.json().catch(() => ({}));
  const session = await getFirebaseSession();
  try {
    if (input.mode === "coach") {
      if (!session) return Response.json({ error: "Please sign in again.", signedOut: true }, { status: 401, headers: privateHeaders });
      return Response.json(await coachReply(session, input), { headers: privateHeaders });
    }
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
    if (input.mode === "assistant") return Response.json(await assistant(session, ip, input), { headers: privateHeaders });
    if (input.mode === "handoff") return Response.json(await handoff(session, input), { headers: privateHeaders });
    return Response.json(await concierge(session ? `c_${session.uid}` : `ip_${ip}`, input), { headers: privateHeaders });
  } catch (error) {
    if (error instanceof SupportError) return Response.json({ error: error.message }, { status: error.status || 400, headers: privateHeaders });
    if (error instanceof BusinessError) return Response.json({ error: error.message }, { status: error.status, headers: privateHeaders });
    console.error("InnovAI failed", error?.message || error);
    return Response.json({ error: "InnovAI is busy. Please try again in a moment." }, { status: 503, headers: privateHeaders });
  }
}
