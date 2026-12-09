import { test } from "node:test";
import assert from "node:assert/strict";
import { WRONG_APP, appAccountMismatch, appForPath, appFromUserAgent, iosAppFromUserAgent, plansOnWeb } from "./app-mode.js";

const WEBVIEW = "Mozilla/5.0 (Linux; Android 14; SM-X110 Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Safari/537.36";
const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)";

test("only the iOS apps are told apart from Android and browsers", () => {
  assert.equal(iosAppFromUserAgent(`${IOS} InnovaCareBusinessApp/1.1`), true);
  assert.equal(iosAppFromUserAgent(`${IPAD} InnovaCareBusinessApp/1.1`), true, "iPad WebViews report a Mac");
  assert.equal(iosAppFromUserAgent(`${IOS} InnovaCareClientApp/1.1`), true);
  assert.equal(iosAppFromUserAgent(`${WEBVIEW} InnovaCareBusinessApp/1.1`), false, "Android keeps plans");
  assert.equal(iosAppFromUserAgent(IOS), false, "Safari on iPhone is the website");
  assert.equal(iosAppFromUserAgent(undefined), false);
});

test("the web plans link leaves the app's own addresses", () => {
  assert.equal(plansOnWeb(), "https://perry-tax-pro-sygepec-v4.firebaseapp.com/portal/business/plan");
  assert.equal(plansOnWeb("CAMPAIGNS"), "https://perry-tax-pro-sygepec-v4.firebaseapp.com/portal/business/plan?upgrade=CAMPAIGNS");
});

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
test("each app takes only its own accounts", () => {
  const client = { role: "CLIENT", accountType: "TAX" };
  const owner = { role: "CLIENT", accountType: "BUSINESS" };
  const preparer = { role: "PREPARER", accountType: "TAX" };
  const support = { role: "SUPPORT" };
  // Business app: owners and staff in, client accounts told to use the client app.
  assert.equal(appAccountMismatch("business", owner), null);
  assert.equal(appAccountMismatch("business", client), "client");
  assert.equal(appAccountMismatch("business", { role: "CLIENT" }), "client", "no accountType means a tax client");
  assert.equal(appAccountMismatch("business", preparer), null);
  // Client app: client accounts in, owners to the business app, staff to the website.
  assert.equal(appAccountMismatch("client", client), null);
  assert.equal(appAccountMismatch("client", owner), "business");
  assert.equal(appAccountMismatch("client", preparer), "staff");
  assert.equal(appAccountMismatch("client", support), "staff");
  // Browsers, older installs and signed-out visitors are not checked.
  assert.equal(appAccountMismatch(null, client), null);
  assert.equal(appAccountMismatch("other", owner), null);
  assert.equal(appAccountMismatch("client", null), null);
  assert.equal(appAccountMismatch("business", { app: "business" }), null, "the signed-out marker has no role");
  for (const k of ["client", "business", "staff"]) assert.ok(WRONG_APP[k]);
});