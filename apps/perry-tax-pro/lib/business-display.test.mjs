import { test } from "node:test";
import assert from "node:assert/strict";
import { matchServiceByName } from "./business-display.js";

const services = [
  { id: "a", name: "Box Braids" }, { id: "b", name: "Boho Knotless" }, { id: "c", name: "Knotless Braids" },
  { id: "d", name: "Kinky Twist" }, { id: "e", name: "Crochet Braids" },
];

test("finds a service from the name a website sends", () => {
  assert.equal(matchServiceByName(services, "Boho Knotless"), "b");
  assert.equal(matchServiceByName(services, "boho-knotless"), "b");
  assert.equal(matchServiceByName(services, "box braid"), "a");
  assert.equal(matchServiceByName(services, "Kinky Twists"), "d");
  assert.equal(matchServiceByName(services, "knotless braids"), "c");
});

test("returns null when nothing fits, so the page keeps its default", () => {
  assert.equal(matchServiceByName(services, "manicure"), null);
  assert.equal(matchServiceByName(services, ""), null);
  assert.equal(matchServiceByName(services, undefined), null);
  assert.equal(matchServiceByName([], "Box Braids"), null);
});
