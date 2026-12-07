// App survey timing, answers and store-rating gate against the Firestore emulator.
// Run through `npm run test:integration`.
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";

const PROJECT = process.env.GCLOUD_PROJECT || "demo-perry-tax";
Object.assign(process.env, {
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT,
  NEXT_PUBLIC_FIREBASE_API_KEY: "fake-api-key",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: `${PROJECT}.appspot.com`,
  SESSION_SECRET: "integration-test-secret-0123456789abcdef",
  SERVICE_ACCESS_TOKEN: "owner",
  STORE_REVIEW: "on",
});

const DAY = 86_400_000;
let surveys;
const owner = { uid: "surveyOwner1", name: "Sam Owner", email: "sam@example.test", accountType: "BUSINESS" };

before(async () => {
  surveys = await import("@/lib/surveys");
});

describe("app surveys", () => {
  test("the first visit starts the clock; after a week the survey shows once a day", async () => {
    const t0 = Date.now();
    assert.equal((await surveys.surveyStatus(owner, "business", { nowMs: t0 })).ask, false);
    const week = await surveys.surveyStatus(owner, "business", { nowMs: t0 + 8 * DAY, platform: "android" });
    assert.equal(week.ask, true);
    assert.equal(week.storeReview, false);
    assert.equal(week.rateUrl, "https://play.google.com/store/apps/details?id=com.innovabook.business");
    assert.equal((await surveys.surveyStatus(owner, "business", { nowMs: t0 + 8 * DAY + 3_600_000 })).ask, false);
  });

  test("an answer is saved and stops the survey; the store rating comes on another day", async () => {
    await assert.rejects(surveys.saveSurvey(owner, "business", { score: 12 }), /0 to 10/);
    await surveys.saveSurvey(owner, "business", { score: 10, ease: 5, uses: ["Clients", "Nope"], comment: "Love the client book", platform: "android", appVersion: "1.4" });
    const later = Date.now() + 20 * DAY;
    const s = await surveys.surveyStatus(owner, "business", { nowMs: later, platform: "android" });
    assert.equal(s.ask, false);
    assert.equal(s.storeReview, true);
    assert.equal((await surveys.surveyStatus(owner, "business", { nowMs: later, platform: "web" })).storeReview, false);
    await surveys.reviewAsked(owner, "business");
    assert.equal((await surveys.surveyStatus(owner, "business", { nowMs: later, platform: "android" })).storeReview, false);
  });

  test("the client app has its own clock, and staff see the results", async () => {
    assert.equal((await surveys.surveyStatus(owner, "client", { nowMs: Date.now() })).ask, false);
    await surveys.dismissSurvey(owner, "client");
    const results = await surveys.surveyResults();
    const mine = results.rows.filter((r) => r.uid === owner.uid);
    assert.equal(mine.length, 1);
    assert.deepEqual(mine[0].uses, ["Clients"]);
    assert.equal(results.byApp.business.nps, 100);
  });
});
