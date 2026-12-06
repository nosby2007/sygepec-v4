import { appMode, getFirebaseSession } from "@/lib/auth";
import { removePushToken, savePushToken } from "@/lib/push";
import { mutationGuard, privateHeaders } from "@/lib/security";

// The app's device token for push notifications. POST { token, platform } registers it
// for the signed-in account; DELETE { token } forgets it (sign-out).
async function handle(req, run) {
  const blocked = mutationGuard(req);
  if (blocked) return blocked;
  const session = await getFirebaseSession();
  if (!session) return Response.json({ error: "Please sign in again.", signedOut: true }, { status: 401, headers: privateHeaders });
  const body = await req.json().catch(() => ({}));
  try {
    await run(session, body);
    return Response.json({ ok: true }, { headers: privateHeaders });
  } catch (error) {
    return Response.json({ error: error.message || "Notifications could not be set up." }, { status: 400, headers: privateHeaders });
  }
}

export async function POST(req) {
  const app = await appMode();
  return handle(req, (s, b) => savePushToken(s, { token: b.token, platform: b.platform, app }));
}

export async function DELETE(req) {
  return handle(req, (s, b) => removePushToken(s, b.token));
}
