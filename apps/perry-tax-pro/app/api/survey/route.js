import { getFirebaseSession } from "@/lib/auth";
import { mutationGuard, privateHeaders } from "@/lib/security";
import { dismissSurvey, reviewAsked, saveSurvey, surveyApp, surveyStatus } from "@/lib/surveys";

// The InnovaBook survey.
//   GET ?platform=android|ios|web  → { app, ask, storeReview, rateUrl }
//   POST { action: "answer", score, ease, uses, comment, … } | { action: "dismiss" } | { action: "reviewAsked" }
const signedOut = () => Response.json({ error: "Please sign in again.", signedOut: true }, { status: 401, headers: privateHeaders });

export async function GET(req) {
  const session = await getFirebaseSession();
  if (!session) return signedOut();
  const platform = new URL(req.url).searchParams.get("platform");
  try {
    return Response.json(await surveyStatus(session, await surveyApp(session), { platform: ["android", "ios"].includes(platform) ? platform : "web" }), { headers: privateHeaders });
  } catch {
    return Response.json({ ask: false, storeReview: false, rateUrl: null }, { headers: privateHeaders });
  }
}

const ACTIONS = {
  answer: (s, app, b) => saveSurvey(s, app, b),
  dismiss: (s, app) => dismissSurvey(s, app),
  reviewAsked: (s, app) => reviewAsked(s, app),
};

export async function POST(req) {
  const blocked = mutationGuard(req);
  if (blocked) return blocked;
  const session = await getFirebaseSession();
  if (!session) return signedOut();
  const body = await req.json().catch(() => ({}));
  const run = ACTIONS[body.action];
  if (!run) return Response.json({ error: "Unsupported action." }, { status: 400, headers: privateHeaders });
  try {
    await run(session, await surveyApp(session), body);
    return Response.json({ ok: true }, { headers: privateHeaders });
  } catch (error) {
    return Response.json({ error: error.status === 400 ? error.message : "Your answer could not be saved. Please try again." }, { status: error.status || 503, headers: privateHeaders });
  }
}
