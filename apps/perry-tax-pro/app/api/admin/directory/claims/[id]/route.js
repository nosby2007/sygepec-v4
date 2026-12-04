import { directoryAdminRoute, readJson } from "@/lib/directory-api";
import { decideClaim } from "@/lib/directory-claims";

// Approve or reject a claim that waits for review.
export async function POST(req, { params }) {
  return directoryAdminRoute(req, async (session) => {
    const body = await readJson(req);
    return decideClaim(session, (await params).id, body?.decision, body?.note);
  });
}