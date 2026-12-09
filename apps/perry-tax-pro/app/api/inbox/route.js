import { getFirebaseSession } from "@/lib/auth";
import { APP_MODES } from "@/lib/app-mode";
import { markAllRead, unreadCount } from "@/lib/inbox";
import { mutationGuard, privateHeaders } from "@/lib/security";

// The bell in both apps. GET ?app=client|business → { unread }; POST { app } marks the
// account's notices in that app as read (opening the notification center).
const appOf = (value) => (APP_MODES.includes(value) ? value : null);

export async function GET(req) {
  const session = await getFirebaseSession();
  const app = appOf(new URL(req.url).searchParams.get("app"));
  if (!session || !app) return Response.json({ unread: 0 }, { headers: privateHeaders });
  return Response.json({ unread: await unreadCount(session.uid, app).catch(() => 0) }, { headers: privateHeaders });
}

export async function POST(req) {
  const blocked = mutationGuard(req);
  if (blocked) return blocked;
  const session = await getFirebaseSession();
  if (!session) return Response.json({ error: "Please sign in again." }, { status: 401, headers: privateHeaders });
  const app = appOf((await req.json().catch(() => ({}))).app);
  if (!app) return Response.json({ error: "Unknown app." }, { status: 400, headers: privateHeaders });
  return Response.json({ read: await markAllRead(session.uid, app) }, { headers: privateHeaders });
}
