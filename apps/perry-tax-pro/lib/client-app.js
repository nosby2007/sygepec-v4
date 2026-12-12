// Client app helpers with no server imports, shared by the screens, the server code and tests.
import { categoryOf } from "@/lib/directory-shared";
import { COUNTRIES, placeLine } from "@/lib/regions";

export const OPEN_STATUSES = ["REQUESTED", "CONFIRMED"];

export const BOOKING_STATUS_LABEL = {
  REQUESTED: "Waiting for confirmation",
  CONFIRMED: "Confirmed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "Missed",
  UNKNOWN: "Unavailable",
};

// Upcoming: still open and not over yet, soonest first. Everything else is past, newest first.
export function splitBookings(rows, nowMs) {
  const isUpcoming = (b) => OPEN_STATUSES.includes(b.status) && b.startMs + (b.minutes || 0) * 60_000 > nowMs;
  return {
    upcoming: rows.filter(isUpcoming).sort((a, b) => a.startMs - b.startMs),
    past: rows.filter((b) => !isUpcoming(b)).sort((a, b) => b.startMs - a.startMs),
  };
}

// The private "My bookings" row saved after a signed-in client books (see firestore rules).
export function clientBookingRecord(ownerUid, booked, nowIso) {
  return {
    tenantId: "perry-tax-pro",
    ownerUid,
    bookingId: booked.id,
    businessId: booked.business.id,
    slug: booked.business.slug,
    businessName: String(booked.business.name || "").slice(0, 120),
    serviceName: String(booked.serviceName || "").slice(0, 120),
    startMs: Math.trunc(booked.startMs),
    link: booked.token,
    createdAt: nowIso,
  };
}

// Which country Explore shows. chosen: the device's saved choice ("ALL" or a code, may be
// empty); detected: the browser's country (Accept-Language), may be empty. A detected
// country without any business falls back to every country, so nobody sees an empty list;
// a country the person chose stays, even when empty. Returns { country, businesses, options }.
export function exploreCountry(businesses, { chosen = "", detected = "" } = {}) {
  const counts = new Map();
  for (const b of businesses) counts.set(b.country || "US", (counts.get(b.country || "US") || 0) + 1);
  const pick = String(chosen || "").toUpperCase();
  let country = pick === "ALL" || COUNTRIES[pick] ? pick : "";
  if (!country) country = counts.has(detected) ? detected : "ALL";
  const codes = new Set([...counts.keys(), ...(country !== "ALL" ? [country] : [])]);
  const options = [...codes].filter((c) => COUNTRIES[c]).map((c) => [c, COUNTRIES[c].label]).sort((a, b) => a[1].localeCompare(b[1]));
  return {
    country,
    options,
    businesses: country === "ALL" ? businesses : businesses.filter((b) => (b.country || "US") === country),
  };
}

// Words people type around what they want: "braids near me in Perry" means braids + Perry.
const FILLER = new Set(["a", "an", "and", "at", "by", "for", "in", "me", "my", "near", "nearby", "of", "on", "the", "to"]);
const plain = (text) => ` ${String(text || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
// Cut to the root, so "braids" finds "Braiding" and "doctors" finds "doctor".
const root = (w) => (w.length > 5 ? w.replace(/(ing|es|s)$/, "") : w.replace(/s$/, ""));
// Every word must start a word of the text. Up to three letters it must be the whole word:
// "car" finds "Car wash" and "cars", never "Wound care".
const hasWords = (text, words) => words.every((w) => (w.length > 3 ? text.includes(` ${root(w)}`) : [w, `${w}s`].some((v) => text.includes(` ${v} `))));
const wordsOf = (query) => {
  const all = plain(query).trim().split(" ").filter(Boolean).slice(0, 8);
  const useful = all.filter((w) => !FILLER.has(w));
  return useful.length ? useful : all;
};
const placeText = (b) => `${b.city || ""} ${b.state || ""} ${b.country ? placeLine(b.city, b.region, b.country) : ""}`;

// One search for the website and the app: name, tagline, services, place and the words of
// the business's category. `city` narrows by place only ("Perry" is also in business names).
export function searchBusinesses(businesses, query, city = "") {
  const words = wordsOf(query);
  const place = wordsOf(city);
  if (!words.length && !place.length) return businesses;
  return businesses.filter((b) => {
    const where = placeText(b);
    if (place.length && !hasWords(plain(where), place)) return false;
    const cat = categoryOf(b.category);
    return hasWords(plain([b.name, b.tagline, where, ...(b.services || []), cat?.label, ...(cat?.words || [])].join(" ")), words);
  });
}

// The shortcuts that find at least one business, so none leads to an empty page.
export const usefulShortcuts = (businesses, shortcuts) => shortcuts.filter((s) => searchBusinesses(businesses, s.q).length > 0);
export function averageRating(reviews) {
  if (!reviews?.length) return null;
  return Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10;
}

// A review the client leaves from "My bookings" (the business-sent links use random IDs).
export const clientFeedbackId = (bookingId) => `c_${bookingId}`;

export function clientFeedbackRecord(session, booking, input, nowIso) {
  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  return {
    tenantId: "perry-tax-pro",
    businessId: booking.businessId,
    bookingId: booking.id,
    requestId: clientFeedbackId(booking.id),
    serviceName: String(booking.service || "").slice(0, 120),
    displayName: String(session.name || "").trim().split(/\s+/)[0].slice(0, 40) || "Customer",
    rating,
    comment: String(input.comment || "").trim().slice(0, 1000),
    publishConsent: input.publishConsent === true,
    featured: false,
    seenAt: null,
    authorUid: session.uid,
    createdAt: nowIso,
  };
}

// Saved businesses: one row per client and business (see firestore rules).
export const favoriteId = (uid, businessId) => `${uid}_${businessId}`;

export function favoriteRecord(uid, business, nowIso) {
  return { tenantId: "perry-tax-pro", ownerUid: uid, businessId: business.businessId, slug: business.slug, createdAt: nowIso };
}
