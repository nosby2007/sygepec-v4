// Client app helpers with no server imports, shared by the screens, the server code and tests.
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

export function searchBusinesses(businesses, query) {
  const words = String(query || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return businesses;
  return businesses.filter((b) => {
    const text = `${b.name} ${b.tagline || ""} ${b.city || ""} ${b.state || ""} ${b.country ? placeLine(b.city, b.region, b.country) : ""} ${(b.services || []).join(" ")}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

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
