import { after } from "next/server";
import { mutationGuard } from "@/lib/security";
import { clientIp } from "@/lib/rate-limit";
import { throttle } from "@/lib/business-booking";
import { looksLikeBot, publicEntryExists, recordEvent } from "@/lib/directory-promo";
import { promoKeyValid, STAT_EVENTS } from "@/lib/directory-shared";

// Counts a click on call / directions / website / book from a directory page. Anonymous
// and best-effort: nothing about the visitor is stored, and the answer is always 204.
const CLICKS = STAT_EVENTS.filter((e) => e !== "views");

export async function POST(req) {
  if (mutationGuard(req)) return new Response(null, { status: 204 });
  const body = await req.json().catch(() => ({}));
  const key = String(body?.key || "");
  const event = String(body?.event || "");
  if (!promoKeyValid(key) || !CLICKS.includes(event) || looksLikeBot(req.headers.get("user-agent"))) return new Response(null, { status: 204 });
  if (!throttle(`dir-event:${clientIp(req)}:${key}:${event}`, 3, 10 * 60_000)) return new Response(null, { status: 204 });
  after(async () => {
    if (await publicEntryExists(key)) await recordEvent(key, event);
  });
  return new Response(null, { status: 204 });
}