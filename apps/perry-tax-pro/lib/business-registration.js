// Small-business registration: the lists and the validation shared by the sign-up form
// (live checks) and the server (the real check). No server-only imports here.
//
// What is stored, and where:
//   taxUsers/{uid}           the owner's account (accountType BUSINESS)
//   bizProfiles/{uid}        the public page, created as a DRAFT (nothing is public yet)
//   bizRegistrations/{uid}   server-only legal and company details (legal name, entity type,
//                            last 4 digits of the EIN, year started, team size, …)
// A full EIN is never stored: only its last 4 digits, like SSNs elsewhere in the app.
// country: any code of lib/regions.js (US by default). Each country has its own regions
// (states, provinces, emirates, or none), postal rule and time zones; the EIN is US-only.
import {
  countryCode, defaultZone, normalizePhone, phoneHint, phoneValid, postalProblem, regionsOf, timeZonesOf, US_STATES, US_TIME_ZONES,
} from "@/lib/regions";

export const ENTITY_TYPES = [
  ["SOLE_PROPRIETOR", "Sole proprietor"],
  ["SINGLE_MEMBER_LLC", "Single-member LLC"],
  ["MULTI_MEMBER_LLC", "Multi-member LLC"],
  ["PARTNERSHIP", "Partnership"],
  ["S_CORPORATION", "S corporation"],
  ["C_CORPORATION", "C corporation"],
  ["NONPROFIT", "Nonprofit"],
  ["NOT_SURE", "Not sure yet"],
];

export const INDUSTRIES = [
  ["BEAUTY", "Beauty, hair & barber"],
  ["WELLNESS", "Health & wellness"],
  ["FITNESS", "Fitness & coaching"],
  ["HOME_SERVICES", "Home services & repairs"],
  ["CLEANING", "Cleaning"],
  ["CONSTRUCTION", "Construction & trades"],
  ["LANDSCAPING", "Landscaping & outdoor"],
  ["AUTO", "Auto services"],
  ["FOOD", "Food, bakery & catering"],
  ["RETAIL", "Retail & online shop"],
  ["EVENTS", "Events, photo & video"],
  ["EDUCATION", "Education & tutoring"],
  ["CHILDCARE", "Childcare"],
  ["TRANSPORT", "Transport & delivery"],
  ["PROFESSIONAL", "Professional services"],
  ["CREATIVE", "Design, media & creative"],
  ["OTHER", "Other"],
];

export const TEAM_SIZES = [["1", "Just me"], ["2-5", "2–5 people"], ["6-10", "6–10 people"], ["11-50", "11–50 people"], ["51+", "More than 50"]];

export const SERVICE_MODES = [
  ["LOCATION", "Customers come to my location"],
  ["MOBILE", "I go to my customers"],
  ["BOTH", "Both"],
  ["ONLINE", "Online only"],
];

// US lists now live in lib/regions.js with the other countries; re-exported for old imports.
export const TIME_ZONES = US_TIME_ZONES;
export { US_STATES };
export const zoneForState = (state) => defaultZone("US", state);
const REGION_WORD = { US: "state", CA: "province", AE: "emirate" };


export const TERMS_VERSION = "2026-11";

const keys = (list) => list.map(([k]) => k);
const text = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const longText = (v, max) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, max);
const pick = (list, v) => (keys(list).includes(v) ? v : "");
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export const slugify = (value) => String(value || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
// While the owner types the link: the same cleaning, but a dash at the end stays, so
// "my-" can become "my-shop". slugify() trims it when the field is left or sent.
export const slugTyping = (value) => String(value || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 40);

// Same rule and reserved words as the server (lib/business-booking.js cleanSlug).
const RESERVED = ["directory", "register", "admin", "portal", "api", "new", "book", "booking"];
export const slugValid = (slug) => /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug) && !RESERVED.includes(slug);

// 9 digits, typed with or without the dash. Only the last 4 are kept.
export function einLast4(value) {
  const digits = String(value || "").replace(/[\s-]/g, "");
  if (!digits) return { ok: true, last4: "" };
  return /^\d{9}$/.test(digits) && !/^(\d)\1{8}$/.test(digits) ? { ok: true, last4: digits.slice(5) } : { ok: false, last4: "" };
}

export const phoneDigits = (v) => String(v || "").replace(/\D/g, "");

// Lists that depend on the country (lib/regions.js): regions (null when the address
// names none), time zones, the zone to preselect.
export const regionsFor = (country) => regionsOf(country);
export const timeZonesFor = (country) => timeZonesOf(country);
export const defaultZoneFor = (country, state) => defaultZone(country, state);

// The checks of each step of the form, so the form can stop at the right step.
// Returns { field: message }.
export function stepErrors(step, f, { currentYear = new Date().getUTCFullYear() } = {}) {
  const e = {};
  if (step === "owner") {
    if (text(f.ownerName, 100).length < 2) e.ownerName = "Enter your full name.";
    if (!emailOk(text(f.email, 254).toLowerCase())) e.email = "Enter a valid email.";
    if (f.ownerPhone && !phoneValid(f.ownerPhone, f.country)) e.ownerPhone = phoneHint(f.country);
  }
  if (step === "business") {
    if (text(f.legalName, 120).length < 2) e.legalName = "Enter the legal name of the business.";
    if (text(f.displayName, 100).length < 2) e.displayName = "Enter the name customers know you by.";
    if (!pick(ENTITY_TYPES, f.entityType)) e.entityType = "Choose a business structure.";
    if (!pick(INDUSTRIES, f.industry)) e.industry = "Choose what your business does.";
    if (!pick(TEAM_SIZES, f.teamSize)) e.teamSize = "Choose your team size.";
    if (countryCode(f.country) === "US" && !einLast4(f.ein).ok) e.ein = "An EIN has 9 digits, like 12-3456789. Leave it empty if you do not have one.";
    if (f.yearStarted !== "" && f.yearStarted !== undefined && f.yearStarted !== null) {
      const y = Number(f.yearStarted);
      if (!Number.isInteger(y) || y < 1900 || y > currentYear) e.yearStarted = `Enter a year between 1900 and ${currentYear}.`;
    }
  }
  if (step === "location") {
    if (!pick(SERVICE_MODES, f.serviceMode)) e.serviceMode = "Choose where you serve customers.";
    const needsAddress = f.serviceMode !== "ONLINE";
    if (needsAddress && text(f.street, 120).length < 3) e.street = "Enter the street address.";
    if (text(f.city, 80).length < 2) e.city = "Enter the city.";
    const regions = regionsOf(f.country);
    if (regions && !keys(regions).includes(String(f.state || "").toUpperCase())) e.state = `Choose the ${REGION_WORD[countryCode(f.country)] || "region"}.`;
    const postal = postalProblem(text(f.zip, 12), f.country);
    if (postal) e.zip = postal;
    if (!keys(timeZonesOf(f.country)).includes(f.timeZone)) e.timeZone = "Choose the time zone.";
    if (f.serviceMode === "MOBILE" || f.serviceMode === "BOTH") {
      const radius = Number(f.serviceRadius);
      if (f.serviceRadius !== "" && (!Number.isInteger(radius) || radius < 1 || radius > 500)) e.serviceRadius = "Enter a distance between 1 and 500 miles.";
    }
  }
  if (step === "page") {
    if (!slugValid(f.slug || "")) e.slug = "Use 3–40 lowercase letters, numbers or dashes.";
    if (f.publicPhone && !phoneValid(f.publicPhone, f.country)) e.publicPhone = phoneHint(f.country);
    if (f.publicEmail && !emailOk(text(f.publicEmail, 254).toLowerCase())) e.publicEmail = "Enter a valid email, or leave it empty.";
    if (f.website && !/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(text(f.website, 200))) e.website = "The website must start with https://";
    if (f.terms !== true) e.terms = "Accept the terms to create the workspace.";
  }
  return e;
}

export const STEPS = ["owner", "business", "location", "page"];

// The whole registration, checked and cleaned. Used by the server.
export function parseBusinessRegistration(input, opts = {}) {
  const f = input && typeof input === "object" ? input : {};
  const errors = Object.assign({}, ...STEPS.map((s) => stepErrors(s, f, opts)));
  const country = countryCode(f.country);
  const state = regionsOf(country) ? String(f.state || "").toUpperCase() : "";
  const mobile = f.serviceMode === "MOBILE" || f.serviceMode === "BOTH";
  const street = f.serviceMode === "ONLINE" ? "" : text(f.street, 120);
  const suite = f.serviceMode === "ONLINE" ? "" : text(f.suite, 30);
  return {
    errors,
    owner: { name: text(f.ownerName, 100), email: text(f.email, 254).toLowerCase(), phone: normalizePhone(text(f.ownerPhone, 30), country) },
    profile: {
      name: text(f.displayName, 100),
      slug: String(f.slug || ""),
      tagline: text(f.tagline, 140),
      description: longText(f.description, 2000),
      phone: normalizePhone(text(f.publicPhone, 30), country),
      email: text(f.publicEmail, 254).toLowerCase(),
      // The street goes on the public page only when customers come to the business.
      address: f.serviceMode === "LOCATION" || f.serviceMode === "BOTH" ? [street, suite].filter(Boolean).join(", ").slice(0, 150) : "",
      city: text(f.city, 80),
      state,
      zip: text(f.zip, 10),
      website: text(f.website, 200),
      status: "DRAFT",
      publicBooking: false,
      autoConfirm: false,
      booking: { timeZone: f.timeZone, country },
    },
    registration: {
      legalName: text(f.legalName, 120),
      displayName: text(f.displayName, 100),
      entityType: pick(ENTITY_TYPES, f.entityType),
      industry: pick(INDUSTRIES, f.industry),
      einLast4: country === "US" ? einLast4(f.ein).last4 || null : null,
      yearStarted: f.yearStarted === "" || f.yearStarted === undefined || f.yearStarted === null ? null : Number(f.yearStarted),
      teamSize: pick(TEAM_SIZES, f.teamSize),
      serviceMode: pick(SERVICE_MODES, f.serviceMode),
      serviceRadiusMiles: mobile && f.serviceRadius !== "" && f.serviceRadius !== undefined ? Number(f.serviceRadius) : null,
      street, suite, city: text(f.city, 80), state, zip: text(f.zip, 10),
      timeZone: f.timeZone,
      country,
      termsVersion: TERMS_VERSION,
    },
  };
}

// The details an owner may change later (Business details card). Same rules as sign-up.
export function parseRegistrationUpdate(input, current = {}, opts = {}) {
  const merged = { ...registrationToForm(current), ...(input && typeof input === "object" ? input : {}) };
  const errors = { ...stepErrors("business", merged, opts), ...stepErrors("location", merged, opts) };
  const { registration } = parseBusinessRegistration({ ...merged, ein: merged.ein || "" }, opts);
  // An empty EIN field on an update keeps the digits already on file.
  if (!merged.ein) registration.einLast4 = current.einLast4 || null;
  return { errors, registration };
}

export function registrationToForm(r = {}) {
  return {
    legalName: r.legalName || "", displayName: r.displayName || "", entityType: r.entityType || "", industry: r.industry || "",
    ein: "", yearStarted: r.yearStarted ?? "", teamSize: r.teamSize || "", serviceMode: r.serviceMode || "",
    serviceRadius: r.serviceRadiusMiles ?? "", street: r.street || "", suite: r.suite || "", city: r.city || "", state: r.state || "", zip: r.zip || "", timeZone: r.timeZone || "America/New_York",
    country: countryCode(r.country),
  };
}

export const labelOf = (list, key) => list.find(([k]) => k === key)?.[1] || "";
