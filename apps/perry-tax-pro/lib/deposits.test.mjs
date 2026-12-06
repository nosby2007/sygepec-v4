import assert from "node:assert/strict";
import { test } from "node:test";
import { depositCents, depositPercentOf } from "./deposits.js";

test("deposit percent is 0 or 10-100", () => {
  assert.equal(depositPercentOf(30), 30);
  assert.equal(depositPercentOf("50"), 50);
  assert.equal(depositPercentOf(5), 0);
  assert.equal(depositPercentOf(150), 0);
  assert.equal(depositPercentOf("x"), 0);
});

test("deposit cents follow the price, with a $1 floor and the price as ceiling", () => {
  assert.equal(depositCents(30, 6000, true), 1800);
  assert.equal(depositCents(100, 6000, true), 6000);
  assert.equal(depositCents(10, 500, true), 100);
  assert.equal(depositCents(10, 80, true), 80);
  assert.equal(depositCents(30, 6000, false), 0, "no deposit before the bank is added");
  assert.equal(depositCents(0, 6000, true), 0);
  assert.equal(depositCents(30, 0, true), 0, "free services need no deposit");
});