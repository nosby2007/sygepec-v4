import { directoryOwnerRoute, readJson } from "@/lib/directory-api";
import { verifyClaimCode } from "@/lib/directory-claims";

export async function POST(req) {
  return directoryOwnerRoute(req, async (session) => {
    const body = await readJson(req);
    return verifyClaimCode(session, String(body?.slug || ""), body?.code);
  });
}