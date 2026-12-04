// Pages opened on a Firebase Hosting address (…firebaseapp.com, …web.app) move to the site's
// own domain, so every link people see, copy or share carries it. Only page views move: the
// native apps (/m), the API, Firebase's reserved /__/ paths and form posts work on any address.
const HOSTING_HOST = /(^|\.)(firebaseapp\.com|web\.app)$/i;

export function canonicalTarget({ method, path, search = "", host }, site, production) {
  if (!production || !site || !["GET", "HEAD"].includes(method)) return null;
  if (/^\/m(\/|$)/.test(path) || path.startsWith("/api/") || path.startsWith("/__/")) return null;
  const name = String(host || "").split(",")[0].trim().split(":")[0];
  if (!HOSTING_HOST.test(name)) return null;
  try {
    const target = new URL(`${path}${search}`, site);
    return HOSTING_HOST.test(target.hostname) ? null : target;
  } catch {
    return null;
  }
}