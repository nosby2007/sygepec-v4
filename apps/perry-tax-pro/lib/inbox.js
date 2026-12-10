import "server-only";
import crypto from "node:crypto";
import { isConflict, patchFields, queryCollection, setDocument, TAX_TENANT } from "@/lib/firebase";
import { serviceToken } from "@/lib/service-identity";
import { sendPush } from "@/lib/push";
import { APP_MODES } from "@/lib/app-mode";
import { kindOf, safeLink } from "@/lib/inbox-shared";

// The notification center behind the bell in both apps.
//
//   inbox/{id}  server-only: tenantId, uid, app (client | business), kind, title, body,
//               link, createdAt, readAt
//
// Every push the apps send is also kept here, so the account sees it even when the phone
// had notifications off. Recording is best-effort and never fails the action behind it.
const KEEP = 60;

export async function addNotice(uid, app, { kind, title, body, link }, { id } = {}) {
  try {
    if (!uid || !APP_MODES.includes(app) || !title) return false;
    const docId = id ? String(id).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 120) : crypto.randomUUID().replace(/-/g, "");
    await setDocument(`inbox/${docId}`, {
      tenantId: TAX_TENANT, uid, app, kind: kindOf(kind),
      title: String(title).slice(0, 140), body: String(body || "").slice(0, 400), link: safeLink(link),
      createdAt: new Date().toISOString(), readAt: null,
    }, await serviceToken(), { createOnly: Boolean(id) });
    return true;
  } catch (error) {
    // createOnly with a fixed id: the same event arrived twice (a webhook retry).
    if (id && (isConflict(error) || error?.status === 400)) return false;
    console.warn(JSON.stringify({ event: "inbox.add.failed", error: String(error?.message || error).slice(0, 200) }));
    return false;
  }
}

// Keeps the notice and sends it to the account's phones.
// The app icon shows the number of unread notices.
export async function notify(uid, app, note, options) {
  const kept = await addNotice(uid, app, note, options);
  const badge = kept ? await unreadCount(uid, app).catch(() => null) : null;
  return sendPush(uid, app, { title: note.title, body: note.body || note.title, link: note.link, badge });
}

export async function listNotices(uid, app) {
  if (!uid) return [];
  const rows = await queryCollection("inbox", await serviceToken(), { filters: [["uid", "EQUAL", uid]], limit: 300 }).catch(() => []);
  return rows
    .filter((r) => r.tenantId === TAX_TENANT && r.app === app)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, KEEP)
    .map(({ id, kind, title, body, link, createdAt, readAt }) => ({ id, kind: kindOf(kind), title, body: body || "", link: safeLink(link), createdAt, readAt: readAt || null }));
}

export async function unreadCount(uid, app) {
  return (await listNotices(uid, app)).filter((n) => !n.readAt).length;
}

export async function markAllRead(uid, app) {
  const unread = (await listNotices(uid, app)).filter((n) => !n.readAt);
  if (!unread.length) return 0;
  const token = await serviceToken();
  const now = new Date().toISOString();
  await Promise.all(unread.map((n) => patchFields(`inbox/${n.id}`, { readAt: now }, token).catch(() => null)));
  // Everything read: the number on the app icon goes away (silent update to the iPhones).
  await sendPush(uid, app, { badge: 0 });
  return unread.length;
}
