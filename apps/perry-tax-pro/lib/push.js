import "server-only";
import crypto from "node:crypto";
import { deleteDocument, getDocument, queryCollection, setDocument, TAX_TENANT } from "@/lib/firebase";
import { serviceToken } from "@/lib/service-identity";
import { APP_MODES } from "@/lib/app-mode";

// Push notifications to the InnovaBook apps through Firebase Cloud Messaging (HTTP v1).
//
//   pushTokens/{sha256(token)}  server-only: uid, app (client | business), platform, token
//
// The app registers its device token after sign-in (POST /api/push). A token belongs to
// one account at a time: signing in with another account on the same phone moves it.
// Sending is best-effort and never fails the action that triggered it.
const PROJECT = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "sygepec-v4";
const tokenId = (token) => crypto.createHash("sha256").update(token).digest("hex");
const validToken = (token) => typeof token === "string" && token.length >= 20 && token.length <= 4096 && !/\s/.test(token);

export async function savePushToken(session, { token, platform, app }) {
  if (!validToken(token)) throw new Error("Invalid device token.");
  if (!APP_MODES.includes(app)) throw new Error("Unknown app.");
  await setDocument(`pushTokens/${tokenId(token)}`, {
    tenantId: TAX_TENANT, uid: session.uid, app, platform: platform === "ios" ? "ios" : "android", token,
    updatedAt: new Date().toISOString(),
  }, await serviceToken());
}

// Sign-out: this phone stops receiving the account's notifications. Only the owner of
// the token may remove it.
export async function removePushToken(session, token) {
  if (!validToken(token)) return;
  const token_ = await serviceToken();
  const row = await getDocument(`pushTokens/${tokenId(token)}`, token_).catch(() => null);
  if (row?.uid === session.uid) await deleteDocument(`pushTokens/${tokenId(token)}`, token_).catch(() => null);
}

const badgeOf = (value) => (Number.isInteger(value) && value >= 0 ? Math.min(value, 999) : null);

// FCM message body: the title and text shown, and the app page to open on tap. badge: the
// number of unread notices, shown on the app icon (the phone draws it; its color is the
// system's). Without a title it is a silent message that only sets the icon's number.
export function fcmMessage(token, { title, body, link, badge }) {
  const count = badgeOf(badge);
  if (!title) {
    return { message: { token, apns: { headers: { "apns-push-type": "alert", "apns-priority": "5" }, payload: { aps: { badge: count ?? 0 } } } } };
  }
  return {
    message: {
      token,
      notification: { title: String(title).slice(0, 120), body: String(body).slice(0, 400) },
      data: link ? { link: String(link) } : {},
      android: { priority: "HIGH", notification: { channel_id: "default", sound: "default", ...(count !== null ? { notification_count: count } : {}) } },
      apns: { payload: { aps: { sound: "default", ...(count !== null ? { badge: count } : {}) } } },
    },
  };
}

// Sends to every phone where this account is signed in to the given app. A silent badge
// update (no title) goes to iPhones only: Android launchers count shown notifications.
export async function sendPush(uid, app, note, fetcher = fetch) {
  try {
    if (!uid) return 0;
    const auth = await serviceToken();
    const rows = (await queryCollection("pushTokens", auth, { filters: [["uid", "EQUAL", uid]], limit: 20 }))
      .filter((r) => r.tenantId === TAX_TENANT && r.app === app && (note.title || r.platform === "ios"));
    let sent = 0;
    for (const row of rows) {
      const res = await fetcher(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${auth}`, "Content-Type": "application/json" },
        body: JSON.stringify(fcmMessage(row.token, note)),
        cache: "no-store",
      });
      if (res.ok) sent++;
      // The app was removed or the token replaced: forget it.
      else if (res.status === 404 || res.status === 400) await deleteDocument(`pushTokens/${tokenId(row.token)}`, auth).catch(() => null);
      else console.warn(JSON.stringify({ event: "push.failed", status: res.status }));
    }
    return sent;
  } catch (error) {
    console.warn(JSON.stringify({ event: "push.error", error: String(error?.message || error).slice(0, 200) }));
    return 0;
  }
}
