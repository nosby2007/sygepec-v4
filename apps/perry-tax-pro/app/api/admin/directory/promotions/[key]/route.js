import { directoryAdminRoute, readJson } from "@/lib/directory-api";
import { savePromotion } from "@/lib/directory-promo";

export async function PUT(req, { params }) {
  return directoryAdminRoute(req, async (session) => savePromotion(session, (await params).key, await readJson(req)));
}