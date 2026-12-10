import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPoint, distanceKm, formatDistance, geocode, geoKey, nearCookie, parseNear, positionFor, sortByDistance } from "@/lib/geo";

const perry = { lat: 32.4582, lng: -83.7316 };
const macon = { lat: 32.8407, lng: -83.6324 };

test("distances and their units", () => {
  const km = distanceKm(perry, macon);
  assert.ok(km > 42 && km < 45, String(km));
  assert.equal(formatDistance(km, "US"), "27 mi");
  assert.equal(formatDistance(2.34, "FR"), "2.3 km");
  assert.equal(formatDistance(0.05, "BF"), "< 0.1 km");
});

test("the visitor's position is kept to about 1 km and checked", () => {
  assert.equal(nearCookie({ lat: 12.371428, lng: -1.519660 }), "12.37,-1.52");
  assert.deepEqual(parseNear("12.37,-1.52"), { lat: 12.37, lng: -1.52 });
  assert.equal(parseNear("abc"), null);
  assert.equal(parseNear("95,10"), null);
  assert.equal(cleanPoint({ lat: 0, lng: 0 }), null);
});

test("nearest first; businesses without a position keep their order at the end", () => {
  const list = [{ name: "Far", geo: macon }, { name: "None A" }, { name: "Close", geo: { lat: 32.46, lng: -83.73 } }, { name: "None B" }];
  const sorted = sortByDistance(list, perry);
  assert.deepEqual(sorted.map((b) => b.name), ["Close", "Far", "None A", "None B"]);
  assert.equal(sorted[2].distanceKm, null);
  assert.equal(sortByDistance(list, null), list);
});

const reply = (body, ok = true) => async () => ({ ok, json: async () => body });

test("an address is looked up once, then kept until it changes", async () => {
  const profile = { address: "1 Main St", city: "Perry", state: "GA", zip: "31069", booking: {} };
  assert.equal(geoKey({ city: "" }), "");
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, ua: init.headers["User-Agent"] }); return { ok: true, json: async () => [{ lat: "32.45821", lon: "-83.73164" }] }; };
  const geo = await geocode(profile, fetchImpl);
  assert.deepEqual(geo, { lat: 32.4582, lng: -83.7316, key: geoKey(profile) });
  assert.match(calls[0].url, /countrycodes=us/);
  assert.match(calls[0].ua, /InnovaBook/);
  assert.equal(await positionFor(profile, { booking: { geo } }, fetchImpl), geo);
  assert.equal(calls.length, 1, "same address: no new lookup");
  await positionFor({ ...profile, address: "2 Main St" }, { booking: { geo } }, fetchImpl);
  assert.equal(calls.length, 2);
});

test("an unknown street falls back to the city; failures give no position", async () => {
  const urls = [];
  const fetchImpl = async (url) => { urls.push(url); return { ok: true, json: async () => (url.includes("street=") ? [] : [{ lat: "12.3714", lon: "-1.5197" }]) }; };
  const bf = await geocode({ address: "Rue 12.34", city: "Ouagadougou", booking: { country: "BF" } }, fetchImpl);
  assert.equal(bf.lat, 12.3714);
  assert.equal(urls.length, 2);
  assert.match(urls[0], /countrycodes=bf/);
  assert.equal(await geocode({ city: "Perry" }, reply([], false)), null);
  assert.equal(await geocode({ city: "Perry" }, async () => { throw new Error("down"); }), null);
});
