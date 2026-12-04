import { directoryOwnerRoute, readJson } from "@/lib/directory-api";
import { startClaim } from "@/lib/directory-claims";

// Starts (or restarts) a claim: sends the SMS code, or files the proof for review.
export async function POST(req) {
  return directoryOwnerRoute(req, async (session) => {
    const body = await readJson(req);
    return startClaim(session, String(body?.slug || ""), body);
  });
}