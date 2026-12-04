import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalTarget } from "./canonical-host.js";

const SITE = "https://innovacaresoftware.com";
const go = (over = {}, production = true) => canonicalTarget({ method: "GET", path: "/business/glamour", search: "", host: "perry-tax-pro-sygepec-v4.firebaseapp.com", ...over }, SITE, production)?.toString() ?? null;

test("Firebase Hosting addresses move to the site's domain, path and query kept", () => {
  assert.equal(go(), "https://innovacaresoftware.com/business/glamour");
  assert.equal(go({ host: "perry-tax-pro-sygepec-v4.web.app", path: "/business/directory", search: "?q=braids" }), "https://innovacaresoftware.com/business/directory?q=braids");
  assert.equal(go({ host: "perry-tax-pro-sygepec-v4.web.app:443" }), "https://innovacaresoftware.com/business/glamour");
});

test("the real domain, the API, the apps, posts and local runs stay put", () => {
  assert.equal(go({ host: "innovacaresoftware.com" }), null);
  assert.equal(go({ host: "tax.innovacaresoftware.com" }), null);
  assert.equal(go({ host: "perry-tax-pro-abc-uc.a.run.app" }), null);
  assert.equal(go({ path: "/api/directory/event" }), null);
  assert.equal(go({ path: "/m/login" }), null);
  assert.equal(go({ path: "/m" }), null);
  assert.equal(go({ path: "/__/auth/handler" }), null);
  assert.equal(go({ method: "POST" }), null);
  assert.equal(go({}, false), null);
  assert.equal(canonicalTarget({ method: "GET", path: "/", host: "x.web.app" }, "https://x.web.app", true), null, "no loop when the site URL is itself a hosting address");
});