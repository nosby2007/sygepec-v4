import { directoryAdminRoute, readJson } from "@/lib/directory-api";
import { saveCollection } from "@/lib/directory-promo";

export async function POST(req) {
  return directoryAdminRoute(req, async (session) => saveCollection(session, null, await readJson(req)));
}