import assert from "node:assert/strict";
import { test } from "node:test";
import { fcmMessage } from "./push.js";

test("FCM message carries the text, the page to open and a sound", () => {
  const m = fcmMessage("tok", { title: "New booking", body: "Braids, Mon 2 PM, Ana", link: "/m/business/appointments" }).message;
  assert.equal(m.token, "tok");
  assert.deepEqual(m.notification, { title: "New booking", body: "Braids, Mon 2 PM, Ana" });
  assert.deepEqual(m.data, { link: "/m/business/appointments" });
  assert.equal(m.android.notification.channel_id, "default");
});

test("FCM message carries the unread count for the app icon", () => {
  const m = fcmMessage("tok", { title: "New booking", body: "x", badge: 3 }).message;
  assert.equal(m.apns.payload.aps.badge, 3);
  assert.equal(m.android.notification.notification_count, 3);
  const none = fcmMessage("tok", { title: "New booking", body: "x" }).message;
  assert.equal(none.apns.payload.aps.badge, undefined);
});

test("A badge-only message is silent and only sets the icon number", () => {
  const m = fcmMessage("tok", { badge: 0 }).message;
  assert.equal(m.notification, undefined);
  assert.deepEqual(m.apns.payload.aps, { badge: 0 });
});

test("FCM message without a link sends empty data and trims long text", () => {
  const m = fcmMessage("tok", { title: "x".repeat(300), body: "y".repeat(900) }).message;
  assert.deepEqual(m.data, {});
  assert.equal(m.notification.title.length, 120);
  assert.equal(m.notification.body.length, 400);
});