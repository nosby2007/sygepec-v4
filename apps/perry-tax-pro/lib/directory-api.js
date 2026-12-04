import "server-only";
import { getFirebaseSession } from "@/lib/auth";
import { isGeneralAdmin } from "@/lib/staff";
import { DirectoryError } from "@/lib/directory";
import { mutationGuard, privateHeaders } from "@/lib/security";
import { RateLimitError } from "@/lib/rate-limit";

// Directory admin API: same-origin check for writes, and the general admin only (the
// Firestore rules check the same role again on every write).
export async function directoryAdminRoute(req, handler) {
  if (req.method !== "GET") {
    const blocked = mutationGuard(req);
    if (blocked) return blocked;
  }
  const session = await getFirebaseSession();
  if (!await isGeneralAdmin(session)) return Response.json({ error: "Only the general admin can manage the directory." }, { status: 403, headers: privateHeaders });
  try {
    return Response.json((await handler(session)) ?? { ok: true }, { headers: privateHeaders });
  } catch (error) {
    return errorResponse(error, "The listing could not be saved. Please try again.");
  }
}

export async function readJson(req) {
  try {
    return await req.json();
  } catch {
    throw new DirectoryError("The request body is not valid JSON.");
  }
}

function errorResponse(error, fallback) {
  if (error instanceof DirectoryError || error instanceof RateLimitError) return Response.json({ error: error.message }, { status: error.status, headers: privateHeaders });
  return Response.json({ error: fallback }, { status: 503, headers: privateHeaders });
}

// Claim API for signed-in business owners (lib/directory-claims.js checks the account type).
export async function directoryOwnerRoute(req, handler) {
  const blocked = mutationGuard(req);
  if (blocked) return blocked;
  const session = await getFirebaseSession();
  if (!session) return Response.json({ error: "Sign in with a business account to claim a listing." }, { status: 401, headers: privateHeaders });
  try {
    return Response.json((await handler(session)) ?? { ok: true }, { headers: privateHeaders });
  } catch (error) {
    return errorResponse(error, "That didn't work. Please try again in a minute.");
  }
}