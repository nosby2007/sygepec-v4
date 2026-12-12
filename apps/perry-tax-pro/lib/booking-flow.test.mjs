import assert from "node:assert/strict";
import test from "node:test";
import { amounts, daysInMonth, monthCells, partsOfDay, sampleAvailability, shiftMonth } from "./booking-flow.js";

test("months move across years and know their length", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2027-01", -1), "2026-12");
  assert.equal(daysInMonth("2028-02"), 29);
  assert.equal(daysInMonth("2026-12"), 31);
});

test("the calendar starts on Monday", () => {
  const december = monthCells("2026-12"); // 1 December 2026 is a Tuesday
  assert.deepEqual(december.slice(0, 2), [null, "2026-12-01"]);
  assert.equal(december.at(-1), "2026-12-31");
  assert.equal(monthCells("2026-06")[0], "2026-06-01"); // a Monday
  assert.equal(monthCells("2026-11").indexOf("2026-11-01"), 6); // a Sunday
});

test("times are grouped by part of the day, empty parts left out", () => {
  const slots = ["08:35", "11:45", "12:00", "17:00"].map((time) => ({ time }));
  assert.deepEqual(partsOfDay(slots).map((p) => [p.label, p.slots.length]), [["Morning", 2], ["Afternoon", 1], ["Evening", 1]]);
  assert.deepEqual(partsOfDay([{ time: "09:00" }]).map((p) => p.label), ["Morning"]);
});

test("the deposit counts toward the price", () => {
  assert.deepEqual(amounts(20000, 5000, true), { total: 20000, now: 5000, later: 15000 });
  assert.deepEqual(amounts(20000, 5000, false), { total: 20000, now: 0, later: 20000 });
  assert.deepEqual(amounts(3000, 5000, true), { total: 3000, now: 3000, later: 0 });
});

test("preview times are only after today", () => {
  const { days } = sampleAvailability("2026-12", "2026-12-11");
  assert.equal(days[0].date, "2026-12-12");
  assert.ok(days.some((d) => d.slots.length));
});
