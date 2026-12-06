// Tells Bing, Yandex, Seznam and Naver (IndexNow; Bing also feeds ChatGPT search and
// Copilot) that the public pages changed, so they are crawled within hours instead of
// weeks. Run after a deploy that changes public content:
//   node scripts/indexnow.mjs            (every URL in the live sitemap)
//   node scripts/indexnow.mjs /tax /blog (only these paths)
// The key is public by design: IndexNow checks it at https://<site>/<key>.txt.
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";
const KEY = "076ca6ec4b2411293899c7fc8899e5b9";

const paths = process.argv.slice(2);
const urls = paths.length
  ? paths.map((p) => new URL(p, SITE).toString())
  : [...(await fetch(new URL("/sitemap.xml", SITE)).then((r) => r.text())).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!urls.length) throw new Error("No URLs to submit.");
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: new URL(`/${KEY}.txt`, SITE).toString(), urlList: urls.slice(0, 10000) }),
});
console.log(`IndexNow: ${res.status} ${res.statusText} for ${urls.length} URLs`);
if (res.status >= 400) process.exitCode = 1;