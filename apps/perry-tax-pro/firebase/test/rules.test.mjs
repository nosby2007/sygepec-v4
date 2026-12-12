// Authorization tests for the Perry Tax Pro rules snippets.
// Run with `npm run test:rules` (needs the Firebase CLI and Java 21+).
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";

const PROJECT = process.env.GCLOUD_PROJECT || "demo-perry-tax";
const FIRESTORE = `http://${process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"}`;
const STORAGE = `http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST || "127.0.0.1:9195"}`;
const BUCKET = `${PROJECT}.appspot.com`;
const DOCS = `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents`;
const T = "perry-tax-pro";

// The emulators accept unsigned tokens; "owner" bypasses rules for seeding.
function token(uid) {
  if (!uid) return null;
  if (uid === "owner") return "owner";
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "none", typ: "JWT" })}.${b64({
    iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: uid, user_id: uid, email: `${uid}@example.test`,
    iat: now, exp: now + 3600, auth_time: now, firebase: { sign_in_provider: "password", identities: {} },
  })}.`;
}

function encode(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  return { mapValue: { fields: fields(value) } };
}
const fields = (data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encode(value)]));
const headers = (uid) => ({ "Content-Type": "application/json", ...(uid ? { Authorization: `Bearer ${token(uid)}` } : {}) });

async function status(promise) {
  const response = await promise;
  await response.arrayBuffer();
  return response.status;
}
const write = (uid, path, data, createOnly = false) =>
  status(fetch(`${DOCS}/${path}${createOnly ? "?currentDocument.exists=false" : ""}`, { method: "PATCH", headers: headers(uid), body: JSON.stringify({ fields: fields(data) }) }));
const read = (uid, path) => status(fetch(`${DOCS}/${path}`, { headers: headers(uid) }));
const increment = (uid, path, amount) => status(fetch(`${DOCS}:commit`, {
  method: "POST", headers: headers(uid),
  body: JSON.stringify({ writes: [{ transform: { document: `projects/${PROJECT}/databases/(default)/documents/${path}`, fieldTransforms: [{ fieldPath: "docCount", increment: encode(amount) }] } }] }),
}));
const upload = (uid, path, contentType = "application/pdf") => status(fetch(`${STORAGE}/v0/b/${BUCKET}/o?uploadType=media&name=${encodeURIComponent(path)}`, {
  method: "POST", headers: { ...headers(uid), "Content-Type": contentType }, body: "%PDF-1.4 test",
}));
const download = (uid, path) => status(fetch(`${STORAGE}/v0/b/${BUCKET}/o/${encodeURIComponent(path)}?alt=media`, { headers: headers(uid) }));
const remove = (uid, path) => status(fetch(`${STORAGE}/v0/b/${BUCKET}/o/${encodeURIComponent(path)}`, { method: "DELETE", headers: headers(uid) }));

const ok = (code) => assert.equal(code, 200, `expected 200, got ${code}`);
const denied = (code) => assert.ok([401, 403].includes(code), `expected a denial, got ${code}`);

const now = "2026-10-24T12:00:00.000Z";
const user = (uid, extra = {}) => ({ uid, name: `User ${uid}`, email: `${uid}@example.test`, phone: null, role: "CLIENT", accountType: "TAX", tenantId: T, createdAt: now, updatedAt: now, ...extra });
const newReturn = (uid, taxYear = 2026, extra = {}) => ({
  tenantId: T, clientId: uid, clientName: `User ${uid}`, clientEmail: `${uid}@example.test`, clientPhone: null,
  preparerId: null, preparerName: null, signatureStatus: "NOT_REQUESTED", signatureMethod: "REMOTE",
  signatureRequestedAt: null, signedAt: null, submissionStatus: "NOT_READY", submissionReference: null,
  submissionNotes: null, submittedAt: null, acceptedAt: null, taxYear, status: "INTAKE", filingStatus: null,
  intake: {}, docCount: 0, createdAt: now, updatedAt: now, ...extra,
});
const seed = (path, data) => write("owner", path, data).then(ok);

before(async () => {
  await fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await seed("taxUsers/alice", user("alice"));
  await seed("taxUsers/bob", user("bob"));
  await seed("taxUsers/prep", user("prep", { role: "PREPARER", accountType: null }));
  await seed("taxUsers/prep2", user("prep2", { role: "PREPARER", accountType: null }));
  await seed("taxUsers/boss", user("boss", { role: "PREPARER", accountType: null, platformAdmin: true }));
  await seed("taxSupportRoles/boss", { tenantId: T, uid: "boss", role: "PLATFORM_ADMIN" });
  await seed("taxSupportRoles/prep2", { tenantId: T, uid: "prep2", role: "SUPPORT_SUPERVISOR" });
  await seed("taxReturns/alice_mine", newReturn("alice", 2024, { status: "IN_REVIEW", preparerId: "prep", preparerName: "User prep", docCount: 1 }));
  await seed("taxUsers/bizA", user("bizA", { accountType: "BUSINESS" }));
  await seed("taxUsers/bizB", user("bizB", { accountType: "BUSINESS" }));
  await seed("taxBusinessEntries/adminReviewEntry", { tenantId: T, clientId: "bizA", taxYear: 2026, kind: "income", category: "Services", amountCents: 50000, date: "2026-10-01", description: "Review", createdAt: now });
  await seed("taxBusinessYearEnd/handoff1", { tenantId: T, clientId: "bizA", taxYear: 2026, status: "SUBMITTED_FOR_REVIEW", report: { entryCount: 1 }, createdAt: now });
  await seed("taxReturns/alice_approved", newReturn("alice", 2024, { status: "IN_REVIEW", docCount: 1, reviewStatus: "READY_TO_SIGN" }));
  for (const [id, status] of [["review", "IN_REVIEW"], ["sign", "READY_TO_SIGN"], ["filed", "FILED"], ["docs", "DOCS_PENDING"]]) {
    await seed(`taxReturns/alice_${id}`, newReturn("alice", 2025, { status, docCount: 1 }));
  }
  await seed("taxBusinessCustomers/custB", { tenantId: T, ownerUid: "bizB", name: "Customer of B", phone: "", email: "", notes: "", createdAt: now });
});

describe("preparers change only what is assigned to them", () => {
  const changed = (extra) => newReturn("alice", 2024, { status: "READY_TO_SIGN", preparerId: "prep", preparerName: "User prep", docCount: 1, ...extra });
  const note = (who, id) => ["taxNotes/" + id, { tenantId: T, returnId: "alice_mine", clientId: "alice", authorId: who, authorName: "User " + who, authorRole: "PREPARER", message: "hello", createdAt: now }];
  const doc = (who, id) => ["taxDocuments/" + id, { tenantId: T, returnId: "alice_mine", clientId: "alice", type: "W2", filename: "a.pdf", storagePath: "tax/perry-tax-pro/alice/alice_mine/" + id + "/a.pdf", mime: "application/pdf", size: 1, uploadedBy: who, createdAt: now }];
  test("every preparer can read", async () => ok(await read("prep2", "taxReturns/alice_mine")));
  test("another preparer cannot change it, whatever other support role they hold", async () => denied(await write("prep2", "taxReturns/alice_mine", changed())));
  test("another preparer cannot post a message or a document on it", async () => {
    denied(await write("prep2", ...note("prep2", "wrongNote"), true));
    denied(await write("prep2", ...doc("prep2", "wrongDoc"), true));
  });
  test("the assigned preparer can change it, post and add a document", async () => {
    ok(await write("prep", "taxReturns/alice_mine", changed()));
    ok(await write("prep", ...note("prep", "rightNote"), true));
    ok(await write("prep", ...doc("prep", "rightDoc"), true));
  });
  test("the assigned preparer cannot give it to someone else", async () => denied(await write("prep", "taxReturns/alice_mine", changed({ preparerId: "prep2", preparerName: "User prep2" }))));
  test("the general admin can change and assign it", async () => ok(await write("boss", "taxReturns/alice_mine", changed({ preparerId: "prep2", preparerName: "User prep2" }))));
  test("the client's own upload and message still work", async () => {
    ok(await write("alice", "taxNotes/aliceNote", { tenantId: T, returnId: "alice_mine", clientId: "alice", authorId: "alice", authorName: "User alice", authorRole: "CLIENT", message: "hello", createdAt: now }, true));
  });
  test("staff collections stay closed to browsers", async () => {
    for (const path of ["taxTasks/x", "taxRefunds/x", "taxCorrections/x", "taxAccessGrants/x", "taxAccountBlocks/x"]) {
      denied(await read("boss", path));
      denied(await write("boss", path, { tenantId: T }));
    }
  });
});

describe("taxReturns", () => {
  test("a client creates their own return with initial workflow values", async () => {
    ok(await write("alice", "taxReturns/alice_2026", newReturn("alice"), true));
  });
  test("a client cannot create a return that claims a signature or submission", async () => {
    denied(await write("bob", "taxReturns/bob_2026", newReturn("bob", 2026, { signatureStatus: "SIGNED" }), true));
    denied(await write("bob", "taxReturns/bob_2026", newReturn("bob", 2026, { submissionStatus: "ACCEPTED" }), true));
    denied(await write("bob", "taxReturns/bob_2026", newReturn("bob", 2026, { docCount: 9 }), true));
  });
  test("a client cannot create returns under arbitrary IDs or with extra fields", async () => {
    denied(await write("bob", "taxReturns/anything", newReturn("bob"), true));
    denied(await write("bob", "taxReturns/bob_2026", newReturn("bob", 2026, { preparerNotes: "x" }), true));
    denied(await write("bob", "taxReturns/alice_2027", newReturn("alice", 2027), true));
  });
  test("a client cannot read another client's return; a preparer can", async () => {
    denied(await read("bob", "taxReturns/alice_review"));
    ok(await read("prep", "taxReturns/alice_review"));
  });
  test("intake is editable during review but frozen once out for signature", async () => {
    ok(await write("alice", "taxReturns/alice_review", newReturn("alice", 2025, { status: "IN_REVIEW", docCount: 1, intake: { note: "fix" }, updatedAt: "2026-10-25T00:00:00.000Z" })));
    denied(await write("alice", "taxReturns/alice_sign", newReturn("alice", 2025, { status: "READY_TO_SIGN", docCount: 1, intake: { note: "fix" } })));
    ok(await write("alice", "taxReturns/alice_sign", newReturn("alice", 2025, { status: "READY_TO_SIGN", docCount: 1, updatedAt: "2026-10-25T00:00:00.000Z" })));
  });
  test("answers approved by the preparer review are frozen for the client", async () => {
    denied(await write("alice", "taxReturns/alice_approved", newReturn("alice", 2024, { status: "IN_REVIEW", docCount: 1, reviewStatus: "READY_TO_SIGN", intake: { note: "sneaky" } })));
    denied(await write("alice", "taxReturns/alice_approved", newReturn("alice", 2024, { status: "IN_REVIEW", docCount: 1, reviewStatus: "IN_PROGRESS" })));
    denied(await write("alice", "taxReturns/alice_review", newReturn("alice", 2025, { status: "IN_REVIEW", docCount: 1, reviewStatus: "APPROVED" })));
  });
  test("a client can move docCount by one either way, never below zero or on a filed return", async () => {
    ok(await increment("alice", "taxReturns/alice_docs", 1));
    ok(await increment("alice", "taxReturns/alice_docs", -1));
    ok(await increment("alice", "taxReturns/alice_docs", -1));
    denied(await increment("alice", "taxReturns/alice_docs", -1));
    denied(await increment("alice", "taxReturns/alice_filed", -1));
    denied(await increment("alice", "taxReturns/alice_docs", 5));
  });
});

describe("taxDocuments, taxNotes and taxAppointments", () => {
  const doc = (extra = {}) => ({
    tenantId: T, returnId: "alice_docs", clientId: "alice", type: "W2", filename: "w2.pdf",
    storagePath: "tax/perry-tax-pro/alice/alice_docs/d1/document.pdf", mime: "application/pdf", size: 10,
    uploadedBy: "alice", createdAt: now, ...extra,
  });
  test("a document record must point at its own return's Storage folder", async () => {
    ok(await write("alice", "taxDocuments/d1", doc(), true));
    denied(await write("alice", "taxDocuments/d2", doc({ storagePath: "tax/perry-tax-pro/bob/bob_2026/x/document.pdf" }), true));
    denied(await write("alice", "taxDocuments/d3", doc({ storagePath: "tax/perry-tax-pro/alice/alice_docs/d1/document.pdf" }), true));
  });
  test("another client cannot attach documents to a return they do not own", async () => {
    denied(await write("bob", "taxDocuments/d4", doc({ uploadedBy: "bob", storagePath: "tax/perry-tax-pro/alice/alice_docs/d4/document.pdf" }), true));
  });
  const note = (extra = {}) => ({ tenantId: T, returnId: "alice_docs", clientId: "alice", authorId: "alice", authorName: "User alice", authorRole: "CLIENT", message: "Hello", createdAt: now, ...extra });
  test("a note must carry the author's real name and role", async () => {
    ok(await write("alice", "taxNotes/n1", note(), true));
    denied(await write("alice", "taxNotes/n2", note({ authorName: "Your Preparer" }), true));
    denied(await write("alice", "taxNotes/n3", note({ authorRole: "PREPARER" }), true));
  });
});

describe("appointment booking", () => {
  const docName = (path) => `projects/${PROJECT}/databases/(default)/documents/${path}`;
  const commit = (uid, writes) => status(fetch(`${DOCS}:commit`, { method: "POST", headers: headers(uid), body: JSON.stringify({ writes }) }));
  const create = (path, data) => ({ update: { name: docName(path), fields: fields(data) }, currentDocument: { exists: false } });
  const replace = (path, data) => ({ update: { name: docName(path), fields: fields(data) }, currentDocument: { exists: true } });
  const drop = (path) => ({ delete: docName(path) });

  const DAY = 86_400_000;
  const cellOf = (ms) => new Date(ms).toISOString().replace(/[-:]/g, "").slice(0, 13) + "Z";
  const startMs = Math.floor((Date.now() + 10 * DAY) / 1_800_000) * 1_800_000;
  const cells = [cellOf(startMs), cellOf(startMs + 1_800_000)];
  const slotIds = cells.map((c) => `${c}_s1`);
  const appointment = (uid, extra = {}) => ({
    tenantId: T, clientId: uid, name: `User ${uid}`, email: `${uid}@example.test`, phone: null,
    scheduledAt: new Date(startMs).toISOString(), startMs, durationMinutes: 45, timeZone: "America/New_York", clientTimeZone: null,
    type: "VIRTUAL", service: "Individual Return", notes: "", status: "REQUESTED", slotIds, rescheduleCount: 0, createdAt: now, updatedAt: now, ...extra,
  });
  const lock = (appointmentId, slotId) => {
    const [cell, seat] = slotId.split("_s");
    return create(`taxAppointmentSlots/${slotId}`, { tenantId: T, appointmentId, cell, seat: Number(seat), createdAt: now });
  };
  const event = (appointmentId, uid, extra = {}) => create(`taxAppointmentEvents/${appointmentId}-${extra.action || "BOOKED"}-${Math.random().toString(36).slice(2)}`, {
    tenantId: T, appointmentId, clientId: uid, actorId: uid, actorName: `User ${uid}`, actorRole: "CLIENT",
    action: "BOOKED", detail: "", visibility: "client", channel: null, createdAt: now, ...extra,
  });
  const book = (uid, id, extra = {}) => commit(uid, [
    create(`taxAppointments/${id}`, appointment(uid, extra)), ...(extra.slotIds || slotIds).map((s) => lock(id, s)), event(id, uid),
  ]);

  test("a client books atomically: appointment, slot locks and history in one commit", async () => {
    ok(await book("alice", "ap1"));
    ok(await read("bob", `taxAppointmentSlots/${slotIds[0]}`));
    denied(await read("bob", "taxAppointments/ap1"));
  });
  test("a second booking on a taken slot fails as a whole", async () => {
    const code = await book("bob", "ap2");
    assert.ok(code === 409 || code === 400, `expected a precondition failure, got ${code}`);
    assert.equal(await read("owner", "taxAppointments/ap2"), 404);
  });
  test("simultaneous bookings of the same slot: exactly one wins", async () => {
    const racers = ["alice", "bob", "alice", "bob", "alice", "bob", "alice", "bob", "alice", "bob"];
    const slot = [`${cellOf(startMs + 2 * DAY)}_s1`];
    const results = await Promise.all(racers.map((uid, i) => book(uid, `race${i}`, { slotIds: slot, startMs: startMs + 2 * DAY })));
    assert.equal(results.filter((code) => code === 200).length, 1, `results: ${results.join(",")}`);
    assert.ok(results.every((code) => [200, 400, 409].includes(code)), `results: ${results.join(",")}`);
  });
  test("clients cannot book in the past, pre-confirm, add a meeting link or skip slot locks", async () => {
    const free = [`${cellOf(startMs + 3 * DAY)}_s1`];
    denied(await book("bob", "ap3", { slotIds: free, startMs: Date.now() - DAY }));
    denied(await book("bob", "ap3", { slotIds: free, status: "CONFIRMED" }));
    denied(await book("bob", "ap3", { slotIds: free, meetingUrl: "https://zoom.us/j/1" }));
    denied(await commit("bob", [create("taxAppointments/ap3", appointment("bob", { slotIds: [] }))]));
    denied(await commit("bob", [create("taxAppointments/ap3", appointment("bob", { slotIds: free })), event("ap3", "bob")]));
  });
  test("slot locks must match their ID and belong to the client's own appointment", async () => {
    const id = `${cellOf(startMs + 4 * DAY)}_s1`;
    denied(await commit("bob", [create(`taxAppointmentSlots/${id}`, { tenantId: T, appointmentId: "ap1", cell: id.split("_s")[0], seat: 1, createdAt: now })]));
    denied(await commit("bob", [
      create("taxAppointments/ap4", appointment("bob", { slotIds: [id] })),
      create(`taxAppointmentSlots/${id}`, { tenantId: T, appointmentId: "ap4", cell: cellOf(startMs + 5 * DAY), seat: 1, createdAt: now }),
      event("ap4", "bob"),
    ]));
  });
  test("another client cannot release someone else's slot", async () => {
    denied(await commit("bob", [drop(`taxAppointmentSlots/${slotIds[0]}`)]));
  });
  test("a client cancels before the cut-off, releasing their slots", async () => {
    ok(await commit("alice", [
      replace("taxAppointments/ap1", appointment("alice", { status: "CANCELLED", slotIds: [], cancelledBy: "CLIENT", cancelReason: "conflict" })),
      ...slotIds.map((s) => drop(`taxAppointmentSlots/${s}`)),
      event("ap1", "alice", { action: "CANCELLED" }),
    ]));
  });
  test("inside the cut-off a client can no longer cancel; a preparer still can", async () => {
    const soon = Math.floor((Date.now() + 2 * 3_600_000) / 1_800_000) * 1_800_000;
    const ids = [`${cellOf(soon)}_s1`];
    await seed("taxAppointments/ap5", appointment("alice", { startMs: soon, scheduledAt: new Date(soon).toISOString(), slotIds: ids }));
    denied(await commit("alice", [replace("taxAppointments/ap5", appointment("alice", { startMs: soon, scheduledAt: new Date(soon).toISOString(), status: "CANCELLED", slotIds: [], cancelledBy: "CLIENT", cancelReason: null }))]));
    ok(await commit("prep", [replace("taxAppointments/ap5", appointment("alice", { startMs: soon, scheduledAt: new Date(soon).toISOString(), status: "CANCELLED", slotIds: [], cancelledBy: "PREPARER", cancelReason: null }))]));
  });
  test("client reschedules are counted and limited", async () => {
    const moved = startMs + 6 * DAY;
    const ids = [`${cellOf(moved)}_s1`];
    await seed("taxAppointments/ap6", appointment("alice", { slotIds: [] }));
    const next = (count) => appointment("alice", { startMs: moved, scheduledAt: new Date(moved).toISOString(), slotIds: ids, rescheduleCount: count });
    denied(await commit("alice", [replace("taxAppointments/ap6", next(2)), lock("ap6", ids[0])]));
    ok(await commit("alice", [replace("taxAppointments/ap6", next(1)), lock("ap6", ids[0]), event("ap6", "alice", { action: "RESCHEDULED" })]));
    await seed("taxAppointments/ap7", appointment("alice", { slotIds: [], rescheduleCount: 3 }));
    const later = [`${cellOf(moved + DAY)}_s1`];
    denied(await commit("alice", [replace("taxAppointments/ap7", appointment("alice", { startMs: moved + DAY, slotIds: later, rescheduleCount: 4 })), lock("ap7", later[0])]));
  });
  test("only preparers set meeting links, and only https Zoom links", async () => {
    await seed("taxAppointments/ap8", appointment("alice", { slotIds: [] }));
    const withLink = (url) => appointment("alice", { slotIds: [], status: "CONFIRMED", meetingUrl: url, meetingInstructions: "Passcode 1", meetingProvider: "ZOOM_MANUAL", meetingUpdatedAt: now });
    denied(await commit("alice", [replace("taxAppointments/ap8", withLink("https://us02web.zoom.us/j/1"))]));
    denied(await commit("prep", [replace("taxAppointments/ap8", withLink("https://evil.test/j/1"))]));
    denied(await commit("prep", [replace("taxAppointments/ap8", withLink("http://zoom.us/j/1"))]));
    ok(await commit("prep", [replace("taxAppointments/ap8", withLink("https://us02web.zoom.us/j/1?pwd=x"))]));
  });
  test("history: clients see only client entries and cannot forge staff ones", async () => {
    await seed("taxAppointmentEvents/internal1", { tenantId: T, appointmentId: "ap8", clientId: "alice", actorId: "prep", actorName: "User prep", actorRole: "PREPARER", action: "NOTE", detail: "x", visibility: "internal", channel: null, createdAt: now });
    await seed("taxAppointmentEvents/client1", { tenantId: T, appointmentId: "ap8", clientId: "alice", actorId: "prep", actorName: "User prep", actorRole: "PREPARER", action: "CONFIRMED", detail: "", visibility: "client", channel: null, createdAt: now });
    denied(await read("alice", "taxAppointmentEvents/internal1"));
    ok(await read("alice", "taxAppointmentEvents/client1"));
    denied(await read("bob", "taxAppointmentEvents/client1"));
    denied(await commit("alice", [event("ap8", "alice", { action: "NOTE", visibility: "internal" })]));
    denied(await commit("alice", [event("ap8", "alice", { action: "CONFIRMED" })]));
    denied(await commit("alice", [event("ap8", "alice", { actorName: "Your Preparer" })]));
    ok(await commit("prep", [event("ap8", "alice", { actorId: "prep", actorName: "User prep", actorRole: "PREPARER", action: "MEETING_SHARED", visibility: "internal", channel: "EMAIL_MANUAL" })]));
  });
  test("the app's history and slot queries are allowed; broader ones are not", async () => {
    const query = (uid, collectionId, filters) => {
      const where = { compositeFilter: { op: "AND", filters: filters.map(([fieldPath, op, value]) => ({ fieldFilter: { field: { fieldPath }, op, value: encode(value) } })) } };
      return status(fetch(`${DOCS}:runQuery`, { method: "POST", headers: headers(uid), body: JSON.stringify({ structuredQuery: { from: [{ collectionId }], where, limit: 50 } }) }));
    };
    const tenant = ["tenantId", "EQUAL", T];
    ok(await query("alice", "taxAppointmentEvents", [["clientId", "EQUAL", "alice"], ["visibility", "EQUAL", "client"], tenant]));
    ok(await query("alice", "taxAppointmentEvents", [["appointmentId", "EQUAL", "ap8"], tenant, ["clientId", "EQUAL", "alice"], ["visibility", "EQUAL", "client"]]));
    denied(await query("alice", "taxAppointmentEvents", [["appointmentId", "EQUAL", "ap8"], tenant, ["clientId", "EQUAL", "alice"]]));
    ok(await query("prep", "taxAppointmentEvents", [["appointmentId", "EQUAL", "ap8"], tenant]));
    ok(await query("bob", "taxAppointmentSlots", [["cell", "GREATER_THAN_OR_EQUAL", "20200101T0000Z"], ["cell", "LESS_THAN", "20991231T0000Z"]]));
    ok(await query("prep", "taxAppointments", [tenant]));
    ok(await query("alice", "taxAppointments", [["clientId", "EQUAL", "alice"], tenant]));
    denied(await query("alice", "taxAppointments", [tenant]));
  });
  test("booking settings: readable by members, writable by preparers only", async () => {
    const settings = {
      tenantId: T, timeZone: "America/New_York", slotMinutes: 30, bufferMinutes: 0, minNoticeHours: 12, horizonDays: 30, capacity: 1,
      cancelCutoffHours: 24, maxReschedules: 3, weekly: { 1: [{ start: "09:00", end: "17:00" }] }, services: [], closedDates: [],
      updatedAt: now, updatedBy: "prep", updatedByName: "User prep",
    };
    denied(await write("alice", "taxSettings/booking", { ...settings, updatedBy: "alice" }));
    denied(await write("prep", "taxSettings/booking", { ...settings, capacity: 50 }));
    ok(await write("prep", "taxSettings/booking", settings));
    ok(await read("alice", "taxSettings/booking"));
    denied(await read("nobody", "taxSettings/booking"));
  });
});

describe("business isolation", () => {
  test("one business cannot read another business's customers", async () => {
    denied(await read("bizA", "taxBusinessCustomers/custB"));
    ok(await read("bizB", "taxBusinessCustomers/custB"));
  });
  test("a tax client cannot write business ledger entries", async () => {
    const entry = { tenantId: T, clientId: "alice", taxYear: 2026, kind: "expense", category: "Supplies", amountCents: 1000, date: "2026-10-01", description: "", createdAt: now };
    denied(await write("alice", "taxBusinessEntries/e1", entry, true));
    ok(await write("bizA", "taxBusinessEntries/e2", { ...entry, clientId: "bizA" }, true));
  });
  test("preparers can inspect business ledger evidence while unrelated tax clients cannot", async () => {
    ok(await read("prep", "taxBusinessEntries/adminReviewEntry"));
    denied(await read("alice", "taxBusinessEntries/adminReviewEntry"));
  });
  test("only preparers manage a submitted business tax handoff without changing its snapshot", async () => {
    const managed = {
      tenantId: T, clientId: "bizA", taxYear: 2026, status: "IN_REVIEW", report: { entryCount: 1 }, createdAt: now,
      priority: "HIGH", dueDate: "2026-11-15", assignedPreparerId: "prep", assignedPreparerName: "User prep",
      internalNote: "Review source records", reviewedAt: now, completedAt: null, updatedAt: now, updatedBy: "prep", updatedByName: "User prep",
    };
    denied(await write("bizA", "taxBusinessYearEnd/handoff1", managed));
    ok(await write("prep", "taxBusinessYearEnd/handoff1", managed));
    denied(await write("prep", "taxBusinessYearEnd/handoff1", { ...managed, report: { entryCount: 99 } }));
  });
});

describe("client app bookings", () => {
  const row = (owner, id, extra = {}) => ({
    tenantId: T, ownerUid: owner, bookingId: id, businessId: "bizA", slug: "biz-a", businessName: "Biz A",
    serviceName: "Cut", startMs: 1793450000000, link: "sealed-token", createdAt: now, ...extra,
  });
  test("a client files a booking under their own account only", async () => {
    ok(await write("alice", "clientBookings/cb1", row("alice", "cb1"), true));
    denied(await write("alice", "clientBookings/cb2", row("bob", "cb2"), true));
    denied(await write("alice", "clientBookings/cb3", row("alice", "other"), true));
    denied(await write("alice", "clientBookings/cb4", row("alice", "cb4", { status: "CONFIRMED" }), true));
    denied(await write(null, "clientBookings/cb5", row("alice", "cb5"), true));
    denied(await write("stranger", "clientBookings/cb6", row("stranger", "cb6"), true));
  });
  test("only the owner reads or removes the row, and it never changes", async () => {
    ok(await read("alice", "clientBookings/cb1"));
    denied(await read("bob", "clientBookings/cb1"));
    denied(await read("bizA", "clientBookings/cb1"));
    denied(await write("alice", "clientBookings/cb1", row("alice", "cb1", { startMs: 1 })));
    denied(await status(fetch(`${DOCS}/clientBookings/cb1`, { method: "DELETE", headers: headers("bob") })));
    ok(await status(fetch(`${DOCS}/clientBookings/cb1`, { method: "DELETE", headers: headers("alice") })));
  });
});

describe("client app favorites and reviews", () => {
  const fav = (owner, businessId, extra = {}) => ({ tenantId: T, ownerUid: owner, businessId, slug: "biz-a", createdAt: now, ...extra });
  const review = (bookingId, extra = {}) => ({
    tenantId: T, businessId: "bizA", bookingId, requestId: `c_${bookingId}`, serviceName: "Cut", displayName: "Alice",
    rating: 5, comment: "Great", publishConsent: true, featured: false, seenAt: null, authorUid: "alice", createdAt: now, ...extra,
  });
  before(async () => {
    await seed("bizProfiles/bizA", { tenantId: T, status: "PUBLISHED", name: "Biz A", slug: "biz-a" });
    await seed("bizProfiles/bizB", { tenantId: T, status: "DRAFT", name: "Biz B", slug: "biz-b" });
    const booking = (status, email = "Alice@Example.test") => ({ tenantId: T, businessId: "bizA", status, customerEmail: email, guestUid: "guest1" });
    await seed("bizBookings/done1", booking("COMPLETED"));
    await seed("bizBookings/open1", booking("CONFIRMED"));
    await seed("bizBookings/else1", booking("COMPLETED", "someone@example.test"));
    for (const id of ["done1", "open1", "else1"]) {
      await seed(`clientBookings/${id}`, { tenantId: T, ownerUid: "alice", bookingId: id, businessId: "bizA", slug: "biz-a", businessName: "Biz A", serviceName: "Cut", startMs: 1, link: "x", createdAt: now });
    }
  });
  test("a client saves published businesses under their own ID only", async () => {
    ok(await write("alice", "clientFavorites/alice_bizA", fav("alice", "bizA"), true));
    denied(await write("alice", "clientFavorites/alice_bizB", fav("alice", "bizB"), true));
    denied(await write("alice", "clientFavorites/bob_bizA", fav("bob", "bizA"), true));
    denied(await write("bob", "clientFavorites/alice_bizA2", fav("alice", "bizA"), true));
    denied(await write("alice", "clientFavorites/alice_bizA", fav("alice", "bizA", { slug: "x" })));
    ok(await read("alice", "clientFavorites/alice_bizA"));
    denied(await read("bob", "clientFavorites/alice_bizA"));
    denied(await status(fetch(`${DOCS}/clientFavorites/alice_bizA`, { method: "DELETE", headers: headers("bob") })));
    ok(await status(fetch(`${DOCS}/clientFavorites/alice_bizA`, { method: "DELETE", headers: headers("alice") })));
  });
  test("a client reviews only their own finished booking, once", async () => {
    denied(await write("alice", "bizFeedback/c_open1", review("open1"), true));
    denied(await write("alice", "bizFeedback/c_else1", review("else1"), true));
    denied(await write("bob", "bizFeedback/c_done1", review("done1", { authorUid: "bob" }), true));
    denied(await write("alice", "bizFeedback/c_done1", review("done1", { featured: true }), true));
    denied(await write("alice", "bizFeedback/x_done1", review("done1", { requestId: "x_done1" }), true));
    ok(await write("alice", "bizFeedback/c_done1", review("done1"), true));
    denied(await write("alice", "bizFeedback/c_done1", review("done1", { rating: 1 })));
    ok(await read("alice", "bizFeedback/c_done1"));
    ok(await read("bizA", "bizFeedback/c_done1"));
    denied(await read("bob", "bizFeedback/c_done1"));
  });
});

describe("Bank details", () => {
  test("nobody reads or writes them directly, including the client and preparers", async () => {
    ok(await write("owner", "taxBankDetails/alice_2026", { tenantId: T, clientId: "alice", sealed: "x" }));
    for (const who of ["alice", "prep", "bob"]) {
      denied(await read(who, "taxBankDetails/alice_2026"));
      denied(await write(who, "taxBankDetails/alice_2026", { tenantId: T, clientId: "alice", sealed: "y" }));
    }
  });
});

describe("Support", () => {
  test("nobody reads or writes support records directly, not even staff", async () => {
    for (const path of ["taxSupportTickets/IC-2611-RULES22", "taxSupportMessages/m1", "taxSupportEvents/e1", "taxSupportAttachments/a1", "taxSupportRoles/supportRulesUser", "taxSupportSettings/sla", "taxSupportCustomerIndex/alice", "taxSupportRate/r1", "taxSupportIdempotency/i1"]) {
      ok(await write("owner", path, { tenantId: T, customerUid: "alice" }));
      for (const who of ["alice", "prep", "bob", "supportRulesUser"]) {
        denied(await read(who, path));
        denied(await write(who, path, { tenantId: T, customerUid: who }));
      }
    }
  });
});

describe("Support files", () => {
  const BODY_SIZE = "%PDF-1.4 test".length;
  const pathOf = (id, side = "external") => `taxsupport/perry-tax-pro/IC-2611-RULES22/${side}/${id}/file.pdf`;
  const record = (id, extra = {}) => write("owner", `taxSupportAttachments/${id}`, {
    tenantId: T, ticketId: "IC-2611-RULES22", customerUid: "alice", uploadedBy: "alice", visibility: "EXTERNAL", state: "UPLOADING",
    storagePath: pathOf(id, extra.visibility === "INTERNAL" ? "internal" : "external"), size: BODY_SIZE, mime: "application/pdf", ...extra,
  });
  const set = (id, extra) => record(id, extra);
  before(async () => {
    ok(await write("owner", "taxSupportRoles/rulesAgent", { tenantId: T, role: "SUPPORT_AGENT" }));
    ok(await write("owner", "taxSupportRoles/rulesSup", { tenantId: T, role: "SUPPORT_SUPERVISOR" }));
  });
  test("no file without a record the server wrote for that person, size and type", async () => {
    denied(await upload("alice", pathOf("no-record")));
    denied(await upload("rulesSup", pathOf("no-record")));
    ok(await record("f-other", { uploadedBy: "bob" }));
    denied(await upload("alice", pathOf("f-other")));
    ok(await record("f-size", { size: 999 }));
    denied(await upload("alice", pathOf("f-size")));
    ok(await record("f-type", { mime: "image/png" }));
    denied(await upload("alice", pathOf("f-type")));
    ok(await record("f-state", { state: "QUARANTINED" }));
    denied(await upload("alice", pathOf("f-state")));
    ok(await record("f-path"));
    denied(await upload("alice", pathOf("f-path", "internal")));
  });
  test("a quarantined file opens for its uploader and a supervisor, not an agent or others", async () => {
    ok(await record("f-q"));
    ok(await upload("alice", pathOf("f-q")));
    ok(await set("f-q", { state: "QUARANTINED" }));
    ok(await download("alice", pathOf("f-q")));
    ok(await download("rulesSup", pathOf("f-q")));
    denied(await download("rulesAgent", pathOf("f-q")));
    denied(await download("bob", pathOf("f-q")));
    denied(await download("prep", pathOf("f-q")));
  });
  test("a released file opens for agents and the customer, not for others", async () => {
    ok(await set("f-q", { state: "AVAILABLE" }));
    ok(await download("rulesAgent", pathOf("f-q")));
    ok(await download("alice", pathOf("f-q")));
    denied(await download("bob", pathOf("f-q")));
  });
  test("a customer never reaches an internal file; nobody overwrites or deletes through the rules", async () => {
    const side = { visibility: "INTERNAL", uploadedBy: "rulesAgent" };
    ok(await record("f-int", side));
    ok(await upload("rulesAgent", pathOf("f-int", "internal")));
    ok(await set("f-int", { ...side, state: "AVAILABLE" }));
    ok(await download("rulesAgent", pathOf("f-int", "internal")));
    denied(await download("alice", pathOf("f-int", "internal")));
    denied(await upload("rulesAgent", pathOf("f-int", "internal")));
    denied(await remove("rulesSup", pathOf("f-int", "internal")));
    denied(await remove("alice", pathOf("f-q")));
  });
});

describe("Storage", () => {
  // Assigned to prep. alice_docs and alice_filed have no preparer.
  const docsFile = "tax/perry-tax-pro/alice/alice_sdocs/d1/document.pdf";
  const filedFile = "tax/perry-tax-pro/alice/alice_sfiled/f1/document.pdf";
  const unassignedFile = "tax/perry-tax-pro/alice/alice_docs/u1/document.pdf";
  before(async () => {
    await seed("taxReturns/alice_sdocs", newReturn("alice", 2023, { status: "DOCS_PENDING", preparerId: "prep", preparerName: "User prep", docCount: 1 }));
    await seed("taxReturns/alice_sfiled", newReturn("alice", 2022, { status: "FILED", preparerId: "prep", preparerName: "User prep", docCount: 1 }));
    await seed("taxUsers/prep3", user("prep3", { role: "PREPARER", accountType: null }));
  });
  test("a client uploads to their own return; others cannot read it", async () => {
    ok(await upload("alice", docsFile));
    ok(await upload("prep", filedFile));
    ok(await download("alice", docsFile));
    ok(await download("prep", docsFile));
    denied(await download("bob", docsFile));
    denied(await upload("bob", "tax/perry-tax-pro/alice/alice_sdocs/x/document.pdf"));
  });
  test("a preparer not assigned to the return cannot reach its files directly", async () => {
    denied(await download("prep2", docsFile));
    denied(await upload("prep2", "tax/perry-tax-pro/alice/alice_sdocs/p2/document.pdf"));
    denied(await remove("prep2", docsFile));
    ok(await upload("alice", unassignedFile));
    denied(await download("prep", unassignedFile), "assignment is per return");
  });
  test("the general admin opens and adds files on any return", async () => {
    ok(await download("boss", docsFile));
    ok(await upload("boss", "tax/perry-tax-pro/alice/alice_docs/b1/document.pdf"));
  });
  test("a fresh reason opens the files for reading only, until it expires", async () => {
    // Mirrored on the preparer's account record, the only place the Storage rules can read it.
    await seed("taxUsers/prep2", user("prep2", { role: "PREPARER", accountType: null, fileGrants: { alice: Date.now() + 10 * 60_000 } }));
    await seed("taxUsers/prep3", user("prep3", { role: "PREPARER", accountType: null, fileGrants: { alice: Date.now() - 60_000 } }));
    ok(await download("prep2", docsFile));
    denied(await upload("prep2", "tax/perry-tax-pro/alice/alice_sdocs/p2/document.pdf"));
    denied(await download("prep3", docsFile));
    denied(await download("prep2", "tax/perry-tax-pro/bob/bob_x/z/document.pdf"), "a reason covers one client");
  });
  test("a client cannot delete files from a filed return; the assigned preparer can", async () => {
    denied(await remove("alice", filedFile));
    assert.ok([200, 204].includes(await remove("alice", docsFile)));
    assert.ok([200, 204].includes(await remove("prep", filedFile)));
  });
});

describe("Blocked accounts", () => {
  const file = "tax/perry-tax-pro/dana/dana_2026/d1/document.pdf";
  const unblock = async () => {
    await seed("taxUsers/dana", user("dana", { blocked: false }));
    return status(fetch(`${DOCS}/taxAccountBlocks/dana`, { method: "DELETE", headers: headers("owner") }));
  };
  before(async () => {
    await seed("taxUsers/dana", user("dana"));
    await seed("taxReturns/dana_2026", newReturn("dana", 2026, { status: "DOCS_PENDING", preparerId: "prep", preparerName: "User prep" }));
    ok(await upload("dana", file));
    await seed("taxAccountBlocks/dana", { tenantId: T, uid: "dana", reason: "Fraud review", at: now, by: "boss" });
    await seed("taxUsers/dana", user("dana", { blocked: true }));
  });
  test("a blocked client cannot use their own token on Firestore", async () => {
    denied(await read("dana", "taxReturns/dana_2026"));
    denied(await read("dana", "taxUsers/dana"));
    denied(await write("dana", "taxNotes/danaNote", { tenantId: T, returnId: "dana_2026", clientId: "dana", authorId: "dana", authorName: "User dana", authorRole: "CLIENT", message: "hi", createdAt: now }, true));
  });
  test("a blocked client cannot use their own token on Storage", async () => {
    denied(await download("dana", file));
    denied(await upload("dana", "tax/perry-tax-pro/dana/dana_2026/d2/document.pdf"));
    denied(await remove("dana", file));
  });
  test("staff still reach the blocked client's return", async () => {
    ok(await read("prep", "taxReturns/dana_2026"));
    ok(await download("prep", file));
  });
  test("unblocking restores access", async () => {
    assert.ok([200, 204].includes(await unblock()));
    ok(await read("dana", "taxReturns/dana_2026"));
    ok(await download("dana", file));
  });
});

describe("Password reset sign-out", () => {
  // The server sets sessionsValidAfter after a reset (lib/password-reset.js). An old token
  // must not be able to remove or lower it, or old app sessions would open again.
  const after = 1_800_000_000_000;
  before(async () => {
    await seed("taxUsers/erin", user("erin", { sessionsValidAfter: after }));
  });
  test("the account holder cannot remove, lower or raise sessionsValidAfter", async () => {
    denied(await write("erin", "taxUsers/erin", user("erin", { name: "Erin New" })), "removing it");
    denied(await write("erin", "taxUsers/erin", user("erin", { sessionsValidAfter: 0 })), "lowering it");
    denied(await write("erin", "taxUsers/erin", user("erin", { sessionsValidAfter: after + 1 })));
  });
  test("the usual profile edit still works and keeps it", async () => {
    ok(await write("erin", "taxUsers/erin", user("erin", { name: "Erin New", sessionsValidAfter: after })));
  });
});

describe("Website Studio", () => {
  // bizWebsites is server-only (lib/website.js): no rule matches it, so the catch-all denies
  // everyone, the owner included. Drafts can only be read through the owner's own API.
  test("nobody reads, lists or writes a website document with a client token", async () => {
    await seed("bizWebsites/bizA", { tenantId: T, businessId: "bizA", draft: { template: "luxury" }, published: { template: "modern" } });
    for (const uid of [null, "alice", "prep", "bizA", "bizB"]) {
      denied(await read(uid, "bizWebsites/bizA"));
      denied(await read(uid, "bizWebsites"));
      denied(await write(uid, "bizWebsites/bizA", { tenantId: T, businessId: "bizA", draft: {} }));
      denied(await write(uid, "bizWebsites/new", { tenantId: T, businessId: "bizA" }, true));
    }
  });
});
