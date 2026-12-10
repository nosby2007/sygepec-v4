import { displayCity, displayState } from "@/lib/directory-shared";
import { countryInfo, formatMoney, isUs, regionName } from "@/lib/regions";
// Presentation helpers shared by public business pages and the owner's screens.

export const WEEK = [[1, "Monday"], [2, "Tuesday"], [3, "Wednesday"], [4, "Thursday"], [5, "Friday"], [6, "Saturday"], [0, "Sunday"]];

const clock = (time) => {
  const [h, m] = time.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

export function weeklySummary(weekly = {}) {
  return WEEK.map(([day, label]) => {
    const windows = weekly[day] || weekly[String(day)] || [];
    return { day, label, text: windows.length ? windows.map((w) => `${clock(w.start)} – ${clock(w.end)}`).join(", ") : "Closed" };
  });
}

// currency: "USD" (default) or the business's own, from currencyOf(profile).
export const money = (cents, currency = "USD") => formatMoney(cents, currency);

export const mediaUrl = (path) => (path ? `/api/public/media/${path}` : null);

// "12 Main St, Macon, GA 31201" in the US; elsewhere the city, the region by name (never a
// bare code: AZ is Abu Dhabi in the Emirates), the postal code and the country:
// "Al Wahda Mall, Abu Dhabi, United Arab Emirates", "12 rue X, Paris 75011, France".
export function addressLine(profile) {
  if (!isUs(profile)) {
    const region = regionName(profile.state, profile);
    const city = displayCity(profile.city);
    const place = [city, region && region !== city ? region : ""].filter(Boolean).join(", ");
    return [profile.address, [place, profile.zip].filter(Boolean).join(" "), countryInfo(profile).label].filter(Boolean).join(", ");
  }
  return [profile.address, [displayCity(profile.city), [displayState(profile.state), profile.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ")].filter(Boolean).join(", ");
}

// "Boho Knotless", "boho-knotless" and "knotless braids (boho)" all find the same service:
// an exact match on letters and digits first, then the best word overlap. null if nothing
// fits, so the page falls back to its first service.
const words = (text) => String(text || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
export function matchServiceByName(services, wanted) {
  const want = words(wanted).slice(0, 12);
  if (!want.length || !services?.length) return null;
  const key = want.join("");
  const exact = services.find((s) => words(s.name).join("") === key);
  if (exact) return exact.id;
  let best = null;
  let bestScore = 0;
  for (const s of services) {
    const have = new Set(words(s.name));
    const score = want.filter((w) => have.has(w) || have.has(w.replace(/s$/, "")) || have.has(`${w}s`)).length / Math.max(want.length, have.size);
    if (score > bestScore) { best = s.id; bestScore = score; }
  }
  return bestScore >= 0.5 ? best : null;
}

// The site's own public address. Links people copy or scan always use it, even when the
// page was opened on a Firebase or Cloud Run address.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com").replace(/\/+$/, "");
export const siteUrl = (path = "/") => new URL(path, `${SITE_URL}/`).toString();
const OWN_HOSTS = /(^|\.)(firebaseapp\.com|web\.app|run\.app)$/i;

// An owner who pasted our hosting address as their "website" gets the real domain instead.
export function publicWebsite(url) {
  try {
    const u = new URL(url);
    return OWN_HOSTS.test(u.hostname) ? siteUrl(`${u.pathname}${u.search}`) : u.toString();
  } catch {
    return null;
  }
}