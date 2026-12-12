import { publishedBusinesses } from "@/lib/business-booking";
import { exploreList } from "@/lib/explore";
import { cleanPoint } from "@/lib/geo";
import { mutationGuard, privateHeaders } from "@/lib/security";

// The Explore list for the country and position the browser keeps. Open to everyone, like
// the page. POST, so the position stays out of addresses and access logs; it is not stored.
// body: { country?, near?: { lat, lng }, q?, languages? } (languages: Hosting drops Accept-Language)
export async function POST(req) {
  const blocked = mutationGuard(req);
  if (blocked) return blocked;
  const input = (await req.json().catch(() => null)) || {};
  try {
    const list = await exploreList(await publishedBusinesses(), {
      country: String(input.country || "").slice(0, 3),
      near: input.near ? cleanPoint(input.near) : null,
      q: String(input.q || "").trim().slice(0, 60),
      languages: String(input.languages || "").slice(0, 200) || req.headers.get("accept-language"),
    });
    return Response.json(list, { headers: privateHeaders });
  } catch {
    return Response.json({ error: "The list could not be updated. Please try again." }, { status: 503, headers: privateHeaders });
  }
}
