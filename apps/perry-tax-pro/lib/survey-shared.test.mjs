import test from "node:test";
import assert from "node:assert/strict";
import { commentPrompt, npsOf, parseSurvey, reviewReady, shouldAsk, storeLink, surveySummary } from "./survey-shared.js";

const DAY = 86_400_000;
const now = Date.parse("2027-03-01T12:00:00Z");
const ago = (days) => new Date(now - days * DAY).toISOString();

test("answers are checked and cleaned", () => {
  const ok = parseSurvey({ score: 9, ease: 4, uses: ["Booking", "Booking", "Hacking"], comment: "  Great\napp  ", platform: "android", trigger: "settings" }, "client");
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.answer.uses, ["Booking"]);
  assert.equal(ok.answer.comment, "Great app");
  assert.equal(ok.answer.trigger, "settings");
  assert.equal(parseSurvey({ score: 11 }, "client").errors.length, 1);
  assert.equal(parseSurvey({ score: 5, ease: 9 }, "business").errors.length, 1);
  assert.equal(parseSurvey({ score: 5 }, "other").errors.length, 1);
  assert.equal(parseSurvey({ score: 0 }, "business").answer.ease, null);
});

test("the survey waits a week, then 4 months after an answer, a month after a dismiss", () => {
  assert.equal(shouldAsk(null, now), false);
  assert.equal(shouldAsk({ firstSeenAt: ago(3) }, now), false);
  assert.equal(shouldAsk({ firstSeenAt: ago(8) }, now), true);
  assert.equal(shouldAsk({ firstSeenAt: ago(200), answeredAt: ago(60) }, now), false);
  assert.equal(shouldAsk({ firstSeenAt: ago(200), answeredAt: ago(121) }, now), true);
  assert.equal(shouldAsk({ firstSeenAt: ago(200), dismissedAt: ago(10) }, now), false);
  assert.equal(shouldAsk({ firstSeenAt: ago(200), dismissedAt: ago(31) }, now), true);
});

test("the store rating is never asked on a survey day, and rarely", () => {
  assert.equal(reviewReady({ firstSeenAt: ago(10) }, now), false);
  assert.equal(reviewReady({ firstSeenAt: ago(20) }, now), true);
  assert.equal(reviewReady({ firstSeenAt: ago(20), answeredAt: ago(0.2) }, now), false);
  assert.equal(reviewReady({ firstSeenAt: ago(20), shownAt: ago(0.5) }, now), false);
  assert.equal(reviewReady({ firstSeenAt: ago(200), reviewAskedAt: ago(30) }, now), false);
  assert.equal(reviewReady({ firstSeenAt: ago(200), reviewAskedAt: ago(130), answeredAt: ago(2) }, now), true);
});

test("NPS and summary", () => {
  assert.equal(npsOf([]), null);
  const rows = [{ score: 10, ease: 5, uses: ["Booking"] }, { score: 9, ease: 4, uses: ["Booking", "Reminders"] }, { score: 7 }, { score: 3, ease: 2 }];
  assert.equal(npsOf(rows), 25);
  const s = surveySummary(rows);
  assert.deepEqual([s.count, s.promoters, s.passives, s.detractors, s.ease], [4, 2, 1, 1, 3.7]);
  assert.deepEqual(s.uses[0], ["Booking", 2]);
  assert.equal(commentPrompt(10), "What do you like most?");
  assert.equal(commentPrompt(4), "What should we fix or add first?");
});

test("store links", () => {
  assert.equal(storeLink("business", "android"), "https://play.google.com/store/apps/details?id=com.innovabook.business");
  assert.equal(storeLink("client", "ios", {}), null);
  assert.equal(storeLink("client", "ios", { client: "123" }), "https://apps.apple.com/app/id123?action=write-review");
});
