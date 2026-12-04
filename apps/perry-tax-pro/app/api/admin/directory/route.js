import { directoryAdminRoute, readJson } from "@/lib/directory-api";
import { listAllListings, saveListing } from "@/lib/directory";

export const GET = (req) => directoryAdminRoute(req, async (session) => ({ listings: await listAllListings(session) }));
export const POST = (req) => directoryAdminRoute(req, async (session) => saveListing(session, null, await readJson(req)));
