import { test } from "node:test";
import assert from "node:assert/strict";
import { appForPath, appFromUserAgent } from "./app-mode.js";

const WEBVIEW = "Mozilla/5.0 (Linux; Android 14; SM-X110 Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Safari/537.36";

test("the native apps are told apart by their user agent", () => {
  assert.equal(appFromUserAgent(`${WEBVIEW} InnovaCareBusinessApp/1.1`), "business");
  assert.equal(appFromUserAgent(`${WEBVIEW} InnovaCareClientApp/1.1`), "client");
  assert.equal(appFromUserAgent(WEBVIEW), null, "older installs and browsers name no app");
  assert.equal(appFromUserAgent(undefined), null);
  assert.equal(appFromUserAgent(""), null);
});

test("the path-based guess is unchanged for older installs", () => {
  assert.equal(appForPath("/m/business/clients"), "business");
  assert.equal(appForPath("/m/login", "/m/business/appointments"), "business");
  assert.equal(appForPath("/m/client/taxes"), "client");
  assert.equal(appForPath("/m/switch"), null);
});