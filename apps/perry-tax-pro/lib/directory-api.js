import "server-only";
import { getFirebaseSession } from "@/lib/auth";
import { isGeneralAdmin } from "@/lib/staff";
import { DirectoryError } from "@/lib/directory";
import { mutationGuard, privateHeaders } from "@/lib/security";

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
    if (error instanceof DirectoryError) return Response.json({ error: error.message }, { status: error.status, headers: privateHeaders });
    return Response.json({ error: "The listing could not be saved. Please try again." }, { status: 503, headers: privateHeaders });
  }
}

export async function readJson(req) {
  try {
    return await req.json();
  } catch {
    throw new DirectoryError("The request body is not valid JSON.");
  }
}
