// Inside the InnovaCare Android/iOS apps the web pages they reach (client portal, plan,
// two-step sign-in...) show an app bar with Back instead of the website's menus. The
// mobile screens report the app only when running in the native shell (AppMark), and
// it is kept as "app" in the sealed session cookie, the only cookie Firebase Hosting
// forwards; signed out, the cookie holds just { app }. Browsers keep the normal website.
export const APP_MODES = ["client", "business"];

// Custom link schemes the apps answer to (AndroidManifest.xml), for coming back from the browser.
export const APP_SCHEMES = { client: "innovacare", business: "innovacarebusiness" };
// Where Stripe returns someone who started in a native app.
export const appReturn = (mode, status) => `/pay/back?app=${mode}&status=${status}`;

// The native shells add their name to the WebView's user agent (appendUserAgent in each
// app's capacitor.config.json). Unlike the cookie marker it never changes with the page
// shown, so it is what keeps the business app and the client app apart. Older installs
// without it fall back to the marker.
export const APP_AGENTS = { business: "InnovaCareBusinessApp", client: "InnovaCareClientApp" };
export function appFromUserAgent(ua = "") {
  const value = String(ua || "");
  if (value.includes(APP_AGENTS.business)) return "business";
  if (value.includes(APP_AGENTS.client)) return "client";
  return null;
}

// The iOS apps sell no InnovaBook plan in the app (App Review Guideline 3.1.1): there the
// business app shows the plan and its status but has no prices to pick and no plan or card
// buttons. Instead a link opens the plans page in the phone's browser, which the US
// storefront allows (3.1.1(a), US). Client deposits pay for services done in person, so
// they stay on Stripe everywhere (3.1.3(e)).
export function iosAppFromUserAgent(ua = "") {
  const value = String(ua || "");
  return appFromUserAgent(value) !== null && !/Android/i.test(value) && /iPhone|iPad|iPod|Macintosh/.test(value);
}

// The plans page in the phone's browser. Firebase Hosting's own address is outside the
// apps' allowNavigation, so the shell hands it to Safari, and the site then moves it to
// its own domain (lib/canonical-host.js).
export const WEB_PLANS_ORIGIN = "https://perry-tax-pro-sygepec-v4.firebaseapp.com";
export const plansOnWeb = (upgrade) => `${WEB_PLANS_ORIGIN}/portal/business/plan${upgrade ? `?upgrade=${encodeURIComponent(upgrade)}` : ""}`;

// Each app takes only its own accounts, so business and personal data never mix on one
// device app: the business app takes business owners (and staff, who go on to /admin),
// the client app takes client accounts. Returns the app the account belongs in instead
// ("client", "business", or "staff" for preparers and support), or null when it fits.
export function appAccountMismatch(app, account) {
  if (!APP_MODES.includes(app) || !account?.role) return null;
  const client = account.role === "CLIENT";
  const owner = client && account.accountType === "BUSINESS";
  if (app === "business") return client && !owner ? "client" : null;
  if (owner) return "business";
  return client ? null : "staff";
}

export const WRONG_APP = {
  client: "This is a client account. Client accounts use the InnovaBook app: download it to sign in.",
  business: "This is a business account. Business accounts use the InnovaBook Business app.",
  staff: "Staff accounts sign in on the InnovaCare website, not in the app.",
};

export const appHome =(mode) => (mode === "business" ? "/m/business/appointments" : "/m/client");
export const appSignIn = (mode) => `/m/login?next=${encodeURIComponent(appHome(mode))}`;

// Which app a mobile screen belongs to, from its path (and the sign-in screen's next).
export function appForPath(pathname, next = "") {
  if (pathname.startsWith("/m/business") || next.startsWith("/m/business")) return "business";
  if (pathname.startsWith("/m/client") || next.startsWith("/m/client")) return "client";
  return null;
}
