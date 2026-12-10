// Distances for Explore: where a business is (from its public address) and how far it is
// from someone browsing. Pure functions plus one fetch; shared by the server and tests.
//
// A business's position rides in its profile's booking map (booking.geo = { lat, lng, key }),
// like its country: the Firestore rules accept no new top-level profile field. key is the
// address it was found from, so the position is looked up again only when the address changes.
//
// The visitor's position never reaches our database: the browser keeps it in a cookie,
// rounded to about 1 km (ib_near = "lat,lng"), only to sort the list it is looking at.
import { countryInfo, countryOf, regionName } from "@/lib/regions";

// The address a position stands for. Empty without a city: no lookup then.
export function geoKey(profile) {
  const city = String(profile?.city || "").trim();
  if (!city) return "";
  return [profile?.address, city, profile?.state, profile?.zip, countryOf(profile)].map((v) => String(v || "").trim().toLowerCase()).join("|");
}

const round = (n, digits) => Math.round(n * 10 ** digits) / 10 ** digits;
const validLat = (n) => Number.isFinite(n) && n >= -90 && n <= 90;
const validLng = (n) => Number.isFinite(n) && n >= -180 && n <= 180;

// A stored or typed position, or null.
export function cleanPoint(value) {
  const lat = Number(value?.lat);
  const lng = Number(value?.lng);
  return validLat(lat) && validLng(lng) && !(lat === 0 && lng === 0) ? { lat, lng } : null;
}

// The cookie the browser keeps: "32.61,-83.73" -> { lat, lng } (about 1 km of precision).
export const nearCookie = ({ lat, lng }) => `${round(lat, 2)},${round(lng, 2)}`;
export function parseNear(value) {
  const [lat, lng] = String(value || "").split(",").map(Number);
  return cleanPoint({ lat, lng });
}

// Great-circle distance in kilometres.
export function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// "1.4 mi" for someone in the US (or the UK), "2.3 km" elsewhere.
export function formatDistance(km, country = "US") {
  const miles = ["US", "GB"].includes(countryOf(country));
  const value = miles ? km / 1.609344 : km;
  const unit = miles ? "mi" : "km";
  if (value < 0.1) return `< 0.1 ${unit}`;
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${unit}`;
}

// Nearest first; businesses without a position keep their order after the others.
export function sortByDistance(businesses, near) {
  if (!near) return businesses;
  return businesses
    .map((b, i) => {
      const at = cleanPoint(b.geo);
      return { ...b, distanceKm: at ? distanceKm(near, at) : null, i };
    })
    .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) || a.i - b.i)
    .map(({ i: _i, ...b }) => b);
}

// Looks up a public business address on OpenStreetMap (Nominatim). Called only when an
// owner saves an address that has changed, so well inside its fair-use policy. Never
// throws: no position just means the business is listed without a distance.
export async function geocode(profile, fetchImpl = fetch, { timeoutMs = 3000 } = {}) {
  if (process.env.GEOCODE_DISABLED === "true" || !geoKey(profile)) return null;
  const country = countryOf(profile);
  const params = new URLSearchParams({ format: "jsonv2", limit: "1", countrycodes: country.toLowerCase(), city: String(profile.city).trim() });
  if (profile.address) params.set("street", String(profile.address).trim());
  const region = country === "US" || country === "CA" ? String(profile.state || "") : regionName(profile.state, country);
  if (region) params.set("state", region);
  if (profile.zip) params.set("postalcode", String(profile.zip).trim());
  params.set("country", countryInfo(country).label);
  const tryOnce = async (query) => {
    const response = await fetchImpl(`https://nominatim.openstreetmap.org/search?${query}`, {
      headers: { "User-Agent": "InnovaBook/1.0 (+https://innovacaresoftware.com/contact)", "Accept-Language": "en" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    const [hit] = await response.json();
    return hit ? cleanPoint({ lat: Number(hit.lat), lng: Number(hit.lon) }) : null;
  };
  try {
    // A street the map does not know still gives the city: close enough for "near me".
    let point = await tryOnce(params);
    if (!point && params.has("street")) {
      params.delete("street");
      params.delete("postalcode");
      point = await tryOnce(params);
    }
    return point ? { lat: round(point.lat, 4), lng: round(point.lng, 4), key: geoKey(profile) } : null;
  } catch {
    return null;
  }
}

// The position to store with a profile being saved: the current one when the address did
// not change, else a new lookup.
export async function positionFor(profile, current, fetchImpl = fetch) {
  const key = geoKey(profile);
  if (!key) return null;
  const kept = current?.booking?.geo;
  if (kept?.key === key && cleanPoint(kept)) return kept;
  return geocode(profile, fetchImpl);
}
