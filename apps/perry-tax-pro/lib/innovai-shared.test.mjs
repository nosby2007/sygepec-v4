import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanCoachAnswer, cleanConciergeQuery, cleanHistory, coachFacts, coachTips, fittingServices, fittingSlots, sameCity } from "./innovai-shared.js";
import { entryScore, profileEntry } from "./directory-shared.js";

const now = Date.parse("2026-12-08T12:00:00Z");
const bare = profileEntry({ businessId: "u1", name: "Glam", slug: "glam", category: "hair-braiding", city: "Perry", state: "GA", publicBooking: false, createdAt: "2025-01-01T00:00:00Z" });

test("coach tips are real score gains, biggest first", () => {
  const tips = coachTips(bare, {}, now);
  assert.equal(tips[0].id, "reviews");
  assert.equal(tips.find((t) => t.id === "online").points, 10); // a claimed page already counts 5 of the 15
  assert.ok(tips.every((t, i) => i === 0 || tips[i - 1].points >= t.points));
  const cover = tips.find((t) => t.id === "cover");
  assert.equal(cover.points, Math.round((entryScore({ ...bare, coverPath: "x" }, {}, now) - entryScore(bare, {}, now)) * 10) / 10);
  // A complete, busy, well-reviewed business has little left to do.
  const full = { ...bare, publicBooking: true, logoPath: "l", coverPath: "c", tagline: "t" };
  assert.deepEqual(coachTips(full, { reviews: 40, rating: 4.9, bookings90: 200 }, now), []);
});

test("coach facts carry no client names or contact details", () => {
  const facts = coachFacts({
    profile: { name: "Glam", category: "hair-braiding", city: "Perry", state: "GA" },
    services: [{ name: "Knotless", priceCents: 15000, durationMinutes: 240 }],
    customers: [{ name: "Jane Doe", email: "jane@example.com", phone: "478", stage: "LAPSED" }, { name: "Ann", stage: "VIP" }],
    score: 40, parts: {}, tips: [], signals: { reviews: 2, rating: 4.5, bookings90: 3 }, nowMs: now,
  });
  const text = JSON.stringify(facts);
  assert.ok(!/Jane|jane@|478|Ann/.test(text));
  assert.equal(facts.clientsNotSeenInAWhile, 1);
  assert.equal(facts.services[0].priceDollars, 150);
});

test("model answers and history are cleaned", () => {
  assert.equal(cleanCoachAnswer({}), null);
  assert.deepEqual(cleanCoachAnswer({ reply: " Hi ", drafts: ["a", "", "b", "c", "d"] }), { reply: "Hi", drafts: ["a", "b", "c"] });
  const h = cleanHistory([{ role: "system", text: "x" }, { role: "user", text: "  hello\u0000 " }, ...Array(12).fill({ role: "assistant", text: "ok" })]);
  assert.equal(h.length, 8);
  assert.ok(h.every((m) => m.role !== "system"));
});

test("concierge query: only known categories, real dates and sane budgets", () => {
  const q = cleanConciergeQuery({ category: "hair-braiding", words: "knotless", city: "Perry", date: "2026-12-12", timeOfDay: "morning", maxPriceDollars: 150, note: "" }, "2026-12-08");
  assert.deepEqual(q, { category: "hair-braiding", words: "knotless", city: "Perry", date: "2026-12-12", timeOfDay: "morning", maxPriceCents: 15000, note: "" });
  const bad = cleanConciergeQuery({ category: "rm -rf", date: "2020-01-01", timeOfDay: "midnight", maxPriceDollars: -3 }, "2026-12-08");
  assert.equal(bad.category, "");
  assert.equal(bad.date, "");
  assert.equal(bad.timeOfDay, "any");
  assert.equal(bad.maxPriceCents, 0);
});

test("services fit the words and the budget", () => {
  const services = [{ name: "Knotless braids", priceCents: 18000 }, { name: "Box braids", priceCents: 12000 }, { name: "Wash", priceCents: 3000 }];
  assert.deepEqual(fittingServices(services, { words: "knotless braids" }).map((s) => s.name), ["Knotless braids", "Box braids", "Wash"]);
  assert.deepEqual(fittingServices(services, { words: "braids", maxPriceCents: 15000 }).map((s) => s.name), ["Box braids", "Wash"]);
  assert.equal(fittingServices(services, { words: "pedicure" }).length, 3);
  assert.deepEqual(fittingServices(services, { maxPriceCents: 1000 }), []);
  assert.equal(fittingServices(services, {}).length, 3);
});

test("slots fit the day and the part of the day", () => {
  const days = [{ date: "2026-12-12", slots: [{ start: "a9" }, { start: "a13" }, { start: "a18" }] }, { date: "2026-12-13", slots: [{ start: "b10" }] }];
  const hour = (s) => Number(s.slice(1));
  assert.deepEqual(fittingSlots(days, { date: "2026-12-12", timeOfDay: "morning" }, hour).map((s) => s.start), ["a9"]);
  assert.deepEqual(fittingSlots(days, { timeOfDay: "morning" }, hour).map((s) => s.start), ["a9", "b10"]);
  assert.deepEqual(fittingSlots(days, { timeOfDay: "evening" }, hour).map((s) => s.start), ["a18"]);
});

test("city matching", () => {
  assert.ok(sameCity("perry", "Perry"));
  assert.ok(sameCity("", "Perry"));
  assert.ok(!sameCity("Macon", "Perry"));
  assert.ok(sameCity("Warner Robins", "Warner Robins"));
});
