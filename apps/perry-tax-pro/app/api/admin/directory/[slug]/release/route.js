import { directoryAdminRoute } from "@/lib/directory-api";
import { releaseClaim } from "@/lib/directory";

export async function POST(req, { params }) {
  return directoryAdminRoute(req, async (session) => releaseClaim(session, (await params).slug));
}