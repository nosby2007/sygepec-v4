import { ownerRoute, readJson } from "@/lib/business-api";
import { BusinessError } from "@/lib/business-booking";
import { getWebsite, publishWebsite, restoreWebsite, saveDraft } from "@/lib/website";

// The signed-in owner's website design. Always their own: no business ID is read from the
// request. Nothing here returns a draft to anyone else.
export const GET = (req) => ownerRoute(req, async (session) => ({ website: await getWebsite(session) }));

// { config, version } → saves the draft. The public page does not change.
export const PUT = (req) => ownerRoute(req, async (session) => ({ website: await saveDraft(session, await readJson(req)) }), {
  failure: "The draft could not be saved. Please try again.",
});

// { action: "publish" | "restore", version, historyId? }
export const POST = (req) => ownerRoute(req, async (session) => {
  const body = await readJson(req);
  if (body.action === "publish") return { website: await publishWebsite(session, body) };
  if (body.action === "restore") return { website: await restoreWebsite(session, body) };
  throw new BusinessError("Unsupported action.");
}, { failure: "The website could not be updated. Please try again." });
