import test from "node:test";
import assert from "node:assert/strict";
import { cleanReport, parseIdList, reasonLabel, toggleId } from "./content-safety.js";

test("block lists keep valid ids only, without duplicates", () => {
  assert.deepEqual(parseIdList("abc123.bad id.abc123.zz_99-x"), ["abc123", "zz_99-x"]);
  assert.deepEqual(parseIdList(undefined), []);
});

test("toggling adds and removes an id", () => {
  const on = toggleId("abc123", "def456", true);
  assert.equal(on, "abc123.def456");
  assert.equal(toggleId(on, "abc123", false), "def456");
  assert.equal(toggleId("", "no", true), "");
});

test("block lists stay small", () => {
  let v = "";
  for (let i = 0; i < 120; i += 1) v = toggleId(v, `biz${String(i).padStart(4, "0")}`, true);
  assert.equal(parseIdList(v).length, 100);
  assert.ok(v.endsWith("biz0119"));
});

test("a report needs a business and a known reason", () => {
  assert.deepEqual(cleanReport({ businessId: "abc123", reason: "spam", details: "  too   many\nlinks " }), { businessId: "abc123", reviewId: null, reason: "spam", details: "too many links" });
  assert.equal(cleanReport({ businessId: "abc123", reviewId: "rev12345", reason: "fake" }).reviewId, "rev12345");
  assert.throws(() => cleanReport({ businessId: "abc123", reason: "nope" }), /reason/);
  assert.throws(() => cleanReport({ businessId: "x", reason: "spam" }), /business/);
  assert.equal(reasonLabel("harassment"), "Harassment or bullying");
});
