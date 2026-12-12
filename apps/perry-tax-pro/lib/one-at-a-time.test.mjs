import assert from "node:assert/strict";
import test from "node:test";
import { oneAtATime } from "./one-at-a-time.js";

// The Website Studio checks for changes right after it opens, when there are none. That empty
// run must not stop the later ones.
test("a run that had nothing to do does not block the next ones", async () => {
  let latest = "modern";
  let stored = "modern";
  const sent = [];
  const slot = { current: null };
  const save = () => oneAtATime(slot, async () => {
    while (latest !== stored) {
      const now = latest;
      await null;
      sent.push(now);
      stored = now;
    }
  });
  await save();
  latest = "luxury";
  await save();
  latest = "creative";
  await save();
  assert.deepEqual(sent, ["luxury", "creative"]);
});

test("calls made during a run join it, and a failure does not block the next run", async () => {
  let runs = 0;
  const slot = { current: null };
  const save = () => oneAtATime(slot, async () => {
    runs += 1;
    await null;
    if (runs === 1) throw new Error("offline");
  });
  const [a, b] = await Promise.allSettled([save(), save()]);
  assert.equal(a.status, "rejected");
  assert.equal(b.status, "rejected");
  assert.equal(runs, 1);
  await save();
  assert.equal(runs, 2);
});