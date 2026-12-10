import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DAY, HOUR, calendarUrl, customerMessage, dueFeedback, dueRebook, dueSoon, feedbackMessage, fullAddress, googleReviewUrl, ownerAlert, rebookMessage, thankYouMessage,
} from "./business-notify-shared.js";

const now = Date.parse("2026-12-03T15:00:00Z");
const profile = {
  name: "Glamour African Hair Braiding", slug: "glamour-african-hair-braiding", phone: "(478) 960-0406",
  email: "owner@example.test", address: "211 Rusty Plow Ln", city: "Perry", state: "GA", zip: "31069",
};
const booking = {
  customerName: "Awa Diallo", customerEmail: "awa@example.test", customerPhone: "+14785550100",
  serviceName: "Boho Knotless", startMs: Date.parse("2026-12-05T15:30:00Z"), timeZone: "America/New_York",
  status: "CONFIRMED", staffName: null, priceCents: 22_000, notes: "Waist length",
};

test("customer messages are branded with the business and carry no price", () => {
  const m = customerMessage("NEW", booking, profile, { manageUrl: "/business/glamour-african-hair-braiding/booking/tok" });
  assert.match(m.subject, /^Booked: Boho Knotless on Saturday, December 5$/);
  assert.match(m.text, /^Hi Awa,/);
  assert.match(m.text, /10:30 AM EST/);
  assert.match(m.text, /https:\/\/innovacaresoftware\.com\/business\/glamour-african-hair-braiding\/booking\/tok/);
  assert.match(m.text, /— Glamour African Hair Braiding\n\(478\) 960-0406\n211 Rusty Plow Ln, Perry, GA 31069$/);
  assert.match(m.sms, /^Glamour African Hair Braiding: Booked:/);
  assert.doesNotMatch(m.sms, /https?:/, "an old long private link never goes in a text");
  assert.match(m.sms, /use the link in your email or call \(478\) 960-0406\.$/);
  assert.ok(m.sms.length < 300);
  assert.doesNotMatch(m.text + m.sms + m.html, /220|\$|InnovaCare Tax|Waist/);
});

test("a short link goes in the text, and the email has a button instead of a raw link", () => {
  const m = customerMessage("NEW", booking, profile, { manageUrl: "/b/Ab3dE9xK2pQr" });
  assert.match(m.sms, /Change or cancel: https:\/\/innovacaresoftware\.com\/b\/Ab3dE9xK2pQr$/);
  assert.ok(m.sms.length < 160);
  assert.match(m.text, /Need to change or cancel\? https:\/\/innovacaresoftware\.com\/b\/Ab3dE9xK2pQr/);
  assert.match(m.html, /<a href="https:\/\/innovacaresoftware\.com\/b\/Ab3dE9xK2pQr"[^>]*>View, change or cancel<\/a>/);
  assert.match(m.html, /Boho Knotless/);
  assert.match(m.html, /211 Rusty Plow Ln, Perry, GA 31069/);
});

test("the email escapes names typed by customers and owners", () => {
  const m = customerMessage("NEW", { ...booking, customerName: "<script>x</script>" }, { ...profile, name: "A & B <Salon>" }, { manageUrl: "/b/Ab3dE9xK2pQr" });
  assert.doesNotMatch(m.html, /<script>|<Salon>/);
  assert.match(m.html, /A &amp; B &lt;Salon&gt;/);
});

test("a request says it awaits confirmation; without a link the phone is offered", () => {
  const m = customerMessage("NEW", { ...booking, status: "REQUESTED" }, profile);
  assert.match(m.subject, /^Request received/);
  assert.match(m.text, /will confirm it shortly/);
  assert.match(m.text, /Call \(478\) 960-0406/);
});

test("cancellation offers to book again and no change link", () => {
  const m = customerMessage("CANCELLED", booking, profile, { manageUrl: "/x" });
  assert.match(m.text, /\/business\/glamour-african-hair-braiding\/book/);
  assert.doesNotMatch(m.text, /change or cancel/);
  assert.doesNotMatch(m.sms, /Manage/);
  assert.match(m.html, />Book a new time<\/a>/);
});

test("the day-before reminder names the day instead of saying tomorrow", () => {
  assert.equal(customerMessage("DAY_BEFORE", booking, profile).subject, "Reminder: Boho Knotless on Saturday, December 5 at 10:30 AM EST");
});

test("see-you-soon includes the full address", () => {
  assert.equal(fullAddress(profile), "211 Rusty Plow Ln, Perry, GA 31069");
  assert.match(customerMessage("SOON", booking, profile).text, /Address: 211 Rusty Plow Ln, Perry, GA 31069\./);
  assert.throws(() => customerMessage("NOPE", booking, profile));
});

test("owner alert lists contact, notes and the bookings link", () => {
  const a = ownerAlert("NEW", { ...booking, status: "REQUESTED" }, profile);
  assert.match(a.subject, /^New booking request \(to confirm\)/);
  assert.match(a.text, /Customer: Awa Diallo \(\+14785550100 · awa@example\.test\)/);
  assert.match(a.text, /Notes: Waist length/);
  assert.match(a.text, /\/portal\/business\/bookings$/);
  assert.match(ownerAlert("CANCELLED", { ...booking, cancelReason: "Sick" }, profile).text, /Reason: Sick/);
});

test("soon reminders: 1–3 hours ahead, once, not for last-minute bookings", () => {
  const rows = [
    { id: "a", status: "CONFIRMED", startMs: now + 2 * HOUR, createdAt: new Date(now - 3 * DAY).toISOString() },
    { id: "b", status: "CONFIRMED", startMs: now + 4 * HOUR, createdAt: new Date(now - 3 * DAY).toISOString() },
    { id: "c", status: "CONFIRMED", startMs: now + 2 * HOUR, createdAt: new Date(now - 3 * DAY).toISOString(), soonReminderSentAt: "x" },
    { id: "d", status: "REQUESTED", startMs: now + 2 * HOUR, createdAt: new Date(now - 3 * DAY).toISOString() },
    { id: "e", status: "CONFIRMED", startMs: now + 2 * HOUR, createdAt: new Date(now - 30 * 60_000).toISOString() },
    { id: "f", status: "CONFIRMED", startMs: now + 30 * 60_000, createdAt: new Date(now - 3 * DAY).toISOString() },
  ];
  assert.deepEqual(dueSoon(rows, now).map((r) => r.id), ["a"]);
});

test("feedback: completed 2 hours to 2 days ago, with an email, once", () => {
  const at = (ms) => new Date(ms).toISOString();
  const rows = [
    { id: "a", status: "COMPLETED", customerEmail: "a@x.test", updatedAt: at(now - 5 * HOUR) },
    { id: "b", status: "COMPLETED", customerEmail: "b@x.test", updatedAt: at(now - HOUR) },
    { id: "c", status: "COMPLETED", customerEmail: "c@x.test", updatedAt: at(now - 3 * DAY) },
    { id: "d", status: "COMPLETED", customerEmail: "", updatedAt: at(now - 5 * HOUR) },
    { id: "e", status: "COMPLETED", customerEmail: "e@x.test", updatedAt: at(now - 5 * HOUR), feedbackRequestedAt: "x" },
    { id: "f", status: "NO_SHOW", customerEmail: "f@x.test", updatedAt: at(now - 5 * HOUR) },
  ];
  assert.deepEqual(dueFeedback(rows, now).map((r) => r.id), ["a"]);
  assert.match(feedbackMessage(booking, profile, "https://x/feedback/t").text, /How was your Boho Knotless\?[\s\S]*https:\/\/x\/feedback\/t/);
});

test("rebook nudges: consented, 6–13 weeks after the last visit, nothing booked, once per visit", () => {
  const b = (email, days, status = "COMPLETED") => ({ customerEmail: email, startMs: now + days * DAY, status, serviceName: "Box Braids" });
  const customers = [
    { id: "1", email: "ok@x.test", marketingConsent: true, name: "Ok" },
    { id: "2", email: "noconsent@x.test", marketingConsent: false },
    { id: "3", email: "optout@x.test", marketingConsent: true },
    { id: "4", email: "booked@x.test", marketingConsent: true },
    { id: "5", email: "recent@x.test", marketingConsent: true },
    { id: "6", email: "old@x.test", marketingConsent: true },
    { id: "7", email: "nudged@x.test", marketingConsent: true, rebookNudgeAt: new Date(now - 2 * DAY).toISOString() },
    { id: "8", email: "OK2@x.test", marketingConsent: true, rebookNudgeAt: new Date(now - 100 * DAY).toISOString() },
  ];
  const bookings = [
    b("ok@x.test", -50), b("ok@x.test", -120), b("noconsent@x.test", -50), b("optout@x.test", -50),
    b("booked@x.test", -50), b("booked@x.test", 7, "CONFIRMED"), b("recent@x.test", -10), b("old@x.test", -120),
    b("nudged@x.test", -50), b("ok2@x.test", -45),
  ];
  const due = dueRebook({ customers, bookings, optedOut: new Set(["optout@x.test"]), nowMs: now });
  assert.deepEqual(due.map((d) => d.customer.id), ["1", "8"]);
  assert.equal(due[0].last.startMs, now - 50 * DAY);
  const m = rebookMessage(customers[0], profile, { lastService: "Box Braids" });
  assert.match(m.text, /your Box Braids at Glamour African Hair Braiding/);
  assert.match(m.text, /\/business\/glamour-african-hair-braiding\/book/);
});

test("the booking email shows the time like an appointment card, with the logo and a calendar button", () => {
  const m = customerMessage("NEW", { ...booking, durationMinutes: 150 }, { ...profile, logoPath: "biz/u1/logo.jpg" }, { manageUrl: "/b/Ab3dE9xK2pQr" });
  assert.match(m.html, /<img src="https:\/\/innovacaresoftware\.com\/api\/public\/media\/biz\/u1\/logo\.jpg"/);
  assert.match(m.html, /Saturday, December 5<br><span[^>]*>10:30 AM EST<\/span>/);
  assert.match(m.html, />2 h 30 min</);
  assert.match(m.html, /href="https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE[^"]*dates=20261205T153000Z%2F20261205T180000Z/);
  assert.match(m.html, />Add to calendar<\/a>/);
  assert.match(m.html, /Visit Glamour African Hair Braiding/);
  // A request is not on the calendar yet.
  assert.doesNotMatch(customerMessage("NEW", { ...booking, status: "REQUESTED" }, profile).html, /Add to calendar/);
});

test("calendar links carry the title, place and times in UTC", () => {
  const url = new URL(calendarUrl({ title: "Braids at Glamour", startMs: Date.parse("2026-12-05T15:30:00Z"), endMs: Date.parse("2026-12-05T17:00:00Z"), location: "Perry, GA" }));
  assert.equal(url.searchParams.get("text"), "Braids at Glamour");
  assert.equal(url.searchParams.get("dates"), "20261205T153000Z/20261205T170000Z");
  assert.equal(url.searchParams.get("location"), "Perry, GA");
});

test("owner alerts, feedback and rebook messages have an HTML version", () => {
  const alert = ownerAlert("NEW", { ...booking, status: "REQUESTED" }, profile);
  assert.match(alert.html, />Confirm or decline<\/a>/);
  assert.match(alert.html, /Awa Diallo/);
  assert.match(alert.html, /Sent with InnovaBook\./);
  assert.match(feedbackMessage(booking, profile, "https://innovacaresoftware.com/feedback/tok").html, /<a href="https:\/\/innovacaresoftware\.com\/feedback\/tok"[^>]*>Rate your visit/);
  assert.match(rebookMessage({ name: "Awa" }, profile, { lastService: "Braids" }).html, />Book my next appointment<\/a>/);
});

test("thank-you after checkout links the InnovaBook review and, when set, Google", () => {
  const feedbackUrl = "https://innovacaresoftware.com/feedback/abcdefghijklmnopqrstuvwxyz012345";
  const plain = thankYouMessage(booking, profile, { feedbackUrl });
  assert.equal(plain.subject, "Thank you for visiting Glamour African Hair Braiding");
  assert.match(plain.text, /Rate your visit: https:\/\/innovacaresoftware\.com\/feedback\//);
  assert.doesNotMatch(plain.text, /Google/);
  assert.doesNotMatch(plain.html, /Review us on Google/);
  assert.doesNotMatch(plain.text, /220|Waist/);
  assert.ok(plain.sms.length < 160);

  const google = "https://g.page/r/CabcDEF123/review";
  const withGoogle = thankYouMessage(booking, { ...profile, booking: { googleReviewUrl: google } }, { feedbackUrl });
  assert.match(withGoogle.text, /Review us on Google: https:\/\/g\.page\/r\/CabcDEF123\/review/);
  assert.match(withGoogle.html, /Review us on Google/);
  assert.match(withGoogle.html, /Rate your visit/);
});

test("only an https Google review link is used", () => {
  assert.equal(googleReviewUrl({ booking: { googleReviewUrl: "https://g.page/r/x/review" } }), "https://g.page/r/x/review");
  assert.equal(googleReviewUrl({ booking: { googleReviewUrl: "javascript:alert(1)" } }), "");
  assert.equal(googleReviewUrl({ booking: { googleReviewUrl: "http://g.page/r/x" } }), "");
  assert.equal(googleReviewUrl({}), "");
});
