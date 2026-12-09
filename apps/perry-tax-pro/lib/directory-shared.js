// Local business directory: categories, cities and the pure rules shared by the public
// pages, the admin screens and the server. No I/O here, so it is unit-tested directly.

// Ordered as shown on the directory home. `words` are what visitors type; they decide
// which category a free-text search lands on. `icon` names come from components/Icon.
export const DIRECTORY_CATEGORIES = [
  { slug: "hair-braiding", label: "Hair braiding", plural: "Hair braiders", icon: "sparkle", words: ["braid", "braids", "braiding", "knotless", "cornrow", "cornrows", "locs", "loc", "twist", "twists", "crochet", "weave"] },
  { slug: "hair-salon", label: "Hair salon", plural: "Hair salons", icon: "sparkle", words: ["hair", "salon", "stylist", "silk press", "color", "relaxer", "wig", "wigs"] },
  { slug: "barber", label: "Barber", plural: "Barbershops", icon: "user", words: ["barber", "barbershop", "haircut", "fade", "lineup", "beard", "shave"] },
  { slug: "nails", label: "Nails", plural: "Nail salons", icon: "sparkle", words: ["nail", "nails", "manicure", "pedicure", "acrylic", "gel"] },
  { slug: "lashes-brows", label: "Lashes & brows", plural: "Lash and brow studios", icon: "eye", words: ["lash", "lashes", "brow", "brows", "eyebrow", "microblading", "threading"] },
  { slug: "skin-care", label: "Skin care", plural: "Skin care studios", icon: "heart", words: ["skin", "facial", "facials", "esthetician", "wax", "waxing"] },
  { slug: "massage-spa", label: "Massage & spa", plural: "Massage and spa", icon: "heart", words: ["massage", "spa", "wellness", "body"] },
  { slug: "makeup", label: "Makeup", plural: "Makeup artists", icon: "sparkle", words: ["makeup", "mua", "bridal makeup"] },
  { slug: "tax-accounting", label: "Tax & accounting", plural: "Tax and accounting", icon: "receipt", words: ["tax", "taxes", "accounting", "accountant", "bookkeeping", "payroll", "irs"] },
  { slug: "health-care", label: "Health care", plural: "Health care providers", icon: "shield", words: ["clinic", "doctor", "nurse", "dental", "dentist", "therapy", "pharmacy", "home care"] },
  { slug: "fitness", label: "Fitness", plural: "Fitness studios", icon: "target", words: ["gym", "fitness", "trainer", "yoga", "pilates"] },
  { slug: "restaurants-food", label: "Restaurants & food", plural: "Restaurants and food", icon: "store", words: ["restaurant", "food", "catering", "bakery", "cake", "cakes", "cafe", "coffee"] },
  { slug: "auto", label: "Auto services", plural: "Auto services", icon: "car", words: ["auto", "car", "mechanic", "tire", "tires", "detailing", "oil change", "body shop"] },
  { slug: "home-services", label: "Home services", plural: "Home services", icon: "home", words: ["plumber", "plumbing", "electrician", "hvac", "roofing", "lawn", "landscaping", "handyman", "pest"] },
  { slug: "cleaning", label: "Cleaning", plural: "Cleaning services", icon: "home", words: ["cleaning", "cleaner", "maid", "janitorial", "pressure washing"] },
  { slug: "photo-events", label: "Photo & events", plural: "Photographers and event pros", icon: "camera", words: ["photographer", "photography", "photo", "dj", "event", "events", "decor", "party", "wedding"] },
  { slug: "child-care", label: "Child care & tutoring", plural: "Child care and tutoring", icon: "users", words: ["daycare", "child care", "childcare", "tutor", "tutoring", "babysitter"] },
  { slug: "retail", label: "Shops & retail", plural: "Shops", icon: "store", words: ["shop", "store", "boutique", "clothing", "beauty supply"] },
  { slug: "other", label: "Other services", plural: "Other local businesses", icon: "building", words: [] },
];

const CATEGORY_BY_SLUG = new Map(DIRECTORY_CATEGORIES.map((c) => [c.slug, c]));
export const categoryOf = (slug) => CATEGORY_BY_SLUG.get(String(slug || "")) || null;
export const isCategory = (slug) => CATEGORY_BY_SLUG.has(String(slug || ""));

// Middle Georgia around Perry. A city page exists for any city that has a listing; these
// are the ones named first and suggested in the admin form.
export const HOME_CITY = { slug: "perry-ga", city: "Perry", state: "GA" };
export const NEARBY_CITIES = ["Perry", "Warner Robins", "Kathleen", "Centerville", "Bonaire", "Byron", "Fort Valley", "Hawkinsville", "Macon", "Cochran", "Unadilla", "Montezuma"];

export function slugify(text, max = 60) {
  return String(text || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max).replace(/-+$/g, "");
}

// "Warner Robins", "GA" -> "warner-robins-ga". Empty without a city.
export function citySlug(city, state) {
  const c = slugify(city, 50);
  if (!c) return "";
  const s = slugify(state, 2);
  return s ? `${c}-${s}` : c;
}

export const cityLabel = (city, state) => [displayCity(city), displayState(state)].filter(Boolean).join(", ");

// Owners type their city however they like ("perry", "WARNER ROBINS"). Pages show it in
// title case; a name that already mixes cases ("McDonough") is kept as typed.
export function displayCity(city) {
  const text = String(city || "").replace(/\s+/g, " ").trim();
  if (!text || (text !== text.toLowerCase() && text !== text.toUpperCase())) return text;
  return text.toLowerCase().replace(/(^|[\s\-'.])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
}
export const displayState = (state) => String(state || "").trim().toUpperCase();

const norm = (text) => ` ${String(text || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim()} `;

// The category a free-text search points to ("knotless braids" -> hair-braiding), or null.
export function categoryForQuery(query) {
  const q = norm(query);
  if (q.trim().length < 2) return null;
  let best = null;
  let bestLen = 0;
  for (const c of DIRECTORY_CATEGORIES) {
    for (const w of [c.label, c.plural, ...c.words]) {
      const n = norm(w);
      if (n.trim() && q.includes(n) && n.length > bestLen) { best = c.slug; bestLen = n.length; }
    }
  }
  return best;
}

// Search over the merged entries: every query word must appear in the name, tagline,
// category label/words or city, so "braids perry" finds braiders in Perry.
export function searchEntries(entries, { q = "", city = "", category = "" } = {}) {
  const words = norm(q).trim().split(" ").filter((w) => w.length > 1).slice(0, 8);
  return entries.filter((e) => {
    if (city && e.citySlug !== city) return false;
    if (category && e.category !== category) return false;
    if (!words.length) return true;
    const cat = categoryOf(e.category);
    const hay = norm([e.name, e.tagline, e.city, e.state, cat?.label, cat?.plural, ...(cat?.words || [])].join(" "));
    return words.every((w) => hay.includes(` ${w}`) || hay.includes(` ${w.replace(/s$/, "")}`));
  });
}

// The directory order: a merit score out of 100 from facts we hold, never from payment
// (featured is a labelled row of its own, see withBadges).
//   signals[e.key] = { reviews, rating, bookings90 } from lib/directory.js
//   reviews   up to 40: the average pulled toward 4.0 until there are enough reviews
//             (a single 5★ can't beat thirty 4.8★), plus a little for volume
//   bookings  up to 25: visits booked in the last 90 days, on a log scale
//   booking   15 when the business takes bookings online, 5 for a claimed page
//   profile   up to 10: logo, cover photo, a tagline
//   new       up to 10 in the first 30 days, fading, so new businesses get seen
// Ties are alphabetical. Listings the admin added (unclaimed) score on facts only and
// stay below working businesses with the same facts.
const PRIOR_RATING = 4;
const PRIOR_WEIGHT = 5;
const round1 = (n) => Math.round(n * 10) / 10;
export function scoreParts(e, s = {}, nowMs = Date.now()) {
  const n = Math.max(0, Number(s.reviews) || 0);
  const avg = Number(s.rating) || 0;
  const rated = n ? (avg * n + PRIOR_RATING * PRIOR_WEIGHT) / (n + PRIOR_WEIGHT) : 0;
  const reviews = n ? ((rated - 1) / 4) * 30 + Math.min(10, Math.log2(1 + n) * 2.5) : 0;
  const bookings = Math.min(25, Math.log2(1 + Math.max(0, Number(s.bookings90) || 0)) * 5);
  const online = e.publicBooking ? 15 : e.claimed ? 5 : 0;
  const profile = (e.logoPath ? 4 : 0) + (e.coverPath ? 4 : 0) + (e.tagline ? 2 : 0);
  const age = (nowMs - Date.parse(e.createdAt || "")) / 86_400_000;
  const fresh = Number.isFinite(age) && age >= 0 && age < 30 ? 10 * (1 - age / 30) : 0;
  return { reviews: round1(reviews), bookings: round1(bookings), online, profile, fresh: round1(fresh), total: round1(reviews + bookings + online + profile + fresh) };
}

export function entryScore(e, s = {}, nowMs = Date.now()) {
  return scoreParts(e, s, nowMs).total;
}

export function rankEntries(entries, signals = {}, nowMs = Date.now()) {
  const scored = entries.map((e) => ({ ...e, score: entryScore(e, signals[e.key], nowMs) }));
  return scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

// A search that names a type of business ("braids") lists that type first, each part in
// rank order, then the other matches.
export function orderForQuery(entries, q) {
  const cat = categoryForQuery(q);
  if (!cat) return entries;
  return [...entries.filter((e) => e.category === cat), ...entries.filter((e) => e.category !== cat)];
}

// Cities and categories that actually have entries, with counts, for navigation and the
// sitemap (no empty pages are linked or indexed).
export function directoryIndex(entries) {
  const cities = new Map();
  const pairs = new Map();
  const cats = new Map();
  for (const e of entries) {
    if (e.citySlug) {
      const c = cities.get(e.citySlug) || { slug: e.citySlug, city: e.city, state: e.state, count: 0 };
      c.count += 1;
      cities.set(e.citySlug, c);
    }
    if (e.category) {
      cats.set(e.category, (cats.get(e.category) || 0) + 1);
      if (e.citySlug) {
        const key = `${e.citySlug}/${e.category}`;
        pairs.set(key, { city: e.citySlug, category: e.category, count: (pairs.get(key)?.count || 0) + 1 });
      }
    }
  }
  const byHome = (a, b) => (b.slug === HOME_CITY.slug) - (a.slug === HOME_CITY.slug) || b.count - a.count || a.city.localeCompare(b.city);
  return {
    cities: [...cities.values()].sort(byHome),
    categories: DIRECTORY_CATEGORIES.filter((c) => cats.has(c.slug)).map((c) => ({ ...c, count: cats.get(c.slug) })),
    pairs: [...pairs.values()],
  };
}

// ---- Listings the admin adds (unclaimed until the owner claims them) ----------------

export const LISTING_STATUSES = ["PUBLISHED", "HIDDEN"];
const LISTING_SLUG = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/;
export const listingSlugValid = (slug) => LISTING_SLUG.test(String(slug || ""));

const clean = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, (ch) => (ch === "\n" ? "\n" : " ")).replace(/[ \t]+/g, " ").trim().slice(0, max);

function cleanUrl(value) {
  const text = clean(value, 200);
  if (!text) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return ["https:", "http:"].includes(url.protocol) && url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

function cleanPhone(value) {
  const text = clean(value, 30);
  if (!text) return "";
  const digits = text.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15 ? text : null;
}

// Only public business facts: name, category, address, phone, website, hours. No photos,
// reviews or text copied from other sites; the owner adds those after claiming.
export function parseListing(input) {
  const src = input && typeof input === "object" ? input : {};
  const errors = [];
  const name = clean(src.name, 100);
  if (name.length < 2) errors.push("Enter the business name.");
  const category = isCategory(src.category) ? src.category : "";
  if (!category) errors.push("Choose a category.");
  const city = clean(src.city, 80);
  if (city.length < 2) errors.push("Enter the city.");
  const state = clean(src.state || "GA", 2).toUpperCase();
  if (!/^[A-Z]{2}$/.test(state)) errors.push("Enter the two-letter state.");
  const zip = clean(src.zip, 10);
  if (zip && !/^\d{5}(-\d{4})?$/.test(zip)) errors.push("Enter a 5-digit ZIP code.");
  const phone = cleanPhone(src.phone);
  if (phone === null) errors.push("Enter a phone number with area code.");
  const website = cleanUrl(src.website);
  if (website === null) errors.push("Enter a valid website address.");
  const slug = clean(src.slug, 60) ? slugify(src.slug) : slugify(`${name} ${city}`);
  if (!listingSlugValid(slug)) errors.push("The page address must be 3–60 lowercase letters, numbers or dashes.");
  return {
    errors,
    listing: {
      name,
      slug,
      category,
      tagline: clean(src.tagline, 140),
      description: clean(src.description, 1200),
      phone: phone || "",
      website: website || "",
      address: clean(src.address, 150),
      city,
      state,
      zip,
      hours: clean(src.hours, 400),
      status: src.status === "HIDDEN" ? "HIDDEN" : "PUBLISHED",
    },
  };
}

// One shape for the public pages, whether the entry is a business workspace or a listing.
export function profileEntry(p) {
  return {
    kind: "business",
    id: p.businessId,
    name: p.name,
    tagline: p.tagline || "",
    category: isCategory(p.category) ? p.category : "",
    city: displayCity(p.city),
    state: displayState(p.state),
    citySlug: citySlug(p.city, p.state),
    href: `/business/${p.slug}`,
    logoPath: p.logoPath || null,
    coverPath: p.coverPath || null,
    publicBooking: p.publicBooking === true,
    claimed: true,
    key: promoKey("business", p.businessId),
    createdAt: p.createdAt || null,
  };
}

export function listingEntry(l) {
  return {
    kind: "listing",
    id: l.id,
    name: l.name,
    tagline: l.tagline || "",
    category: isCategory(l.category) ? l.category : "",
    city: displayCity(l.city),
    state: displayState(l.state),
    citySlug: citySlug(l.city, l.state),
    href: `/business/directory/listing/${l.slug}`,
    logoPath: null,
    publicBooking: false,
    claimed: l.claimStatus === "CLAIMED",
    phone: l.phone || "",
    key: promoKey("listing", l.slug),
    createdAt: l.createdAt || null,
  };
}

// A listing whose owner has a published workspace of their own is shown once, as the
// workspace (linkedBusinessId is set when a claim is approved, phase 2).
export function mergeEntries(profiles, listings) {
  const linked = new Set(profiles.map((p) => p.businessId));
  return [
    ...profiles.map(profileEntry),
    ...listings.filter((l) => !(l.linkedBusinessId && linked.has(l.linkedBusinessId))).map(listingEntry),
  ];
}

// Plain-text answers for a city/category page; built only from counts and names, so
// nothing is claimed about any business.
export function categoryFaq(category, cityName, entries) {
  const cat = categoryOf(category);
  if (!cat) return [];
  const booking = entries.filter((e) => e.publicBooking);
  const label = cat.plural.toLowerCase();
  return [
    { q: `How many ${label} are listed in ${cityName}?`, a: `${entries.length} ${entries.length === 1 ? "business is" : "businesses are"} listed in ${cityName} under ${cat.label.toLowerCase()} right now.` },
    { q: `Can I book ${label} in ${cityName} online?`, a: booking.length ? `Yes. ${booking.slice(0, 3).map((e) => e.name).join(", ")}${booking.length > 3 ? " and others" : ""} take bookings online through their page.` : "Not yet through this directory. Call the business, or check back: owners can turn on online booking once they claim their page." },
    { q: "I own one of these businesses. How do I update the page?", a: "Open your listing and choose \"Claim this business\". After we verify that you own it, you can edit the details, add photos and services, and take bookings." },
  ];
}
// ---- Claims (phase 2) -------------------------------------------------------------

export const CLAIM_METHODS = ["SMS", "REVIEW"];
export const CLAIM_ROLES = ["Owner", "Co-owner", "Manager", "Authorized employee"];
export const CLAIM_STATUSES = ["CODE_SENT", "PENDING", "APPROVED", "REJECTED"];
// One claim per person per listing: asking again replaces the earlier attempt.
export const claimId = (slug, uid) => `${slug}__${uid}`;

// What the claimant tells us. A code sent to the listing's own phone proves control of the
// business line; otherwise a person checks the proof (a Georgia registration or license
// number, or a short note) before approving.
export function parseClaim(input) {
  const src = input && typeof input === "object" ? input : {};
  const errors = [];
  const method = CLAIM_METHODS.includes(src.method) ? src.method : "";
  if (!method) errors.push("Choose how to verify.");
  const role = CLAIM_ROLES.includes(src.role) ? src.role : "";
  if (!role) errors.push("Choose your role at the business.");
  const evidence = clean(src.evidence, 120);
  const note = clean(src.note, 600);
  if (method === "REVIEW" && evidence.length < 3 && note.length < 10) errors.push("Give a registration or license number, or tell us how we can confirm you own the business.");
  return { errors, claim: { method, role, evidence, note } };
}

// ---- Promotion (phase 3) ----------------------------------------------------------

// dirPromotions/{key} and dirStats/{key}_{yyyymm} are keyed by the entry: "b_<uid>" for a
// business workspace, "l_<slug>" for a listing.
export const promoKey = (kind, id) => `${kind === "business" ? "b" : "l"}_${id}`;
const PROMO_KEY = /^(b_[A-Za-z0-9]{1,128}|l_[a-z0-9][a-z0-9-]{1,58}[a-z0-9])$/;
export const promoKeyValid = (key) => PROMO_KEY.test(String(key || ""));

export const STAT_EVENTS = ["views", "call", "directions", "website", "book"];
export const monthKey = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 7).replace("-", "");
export const lastMonthKey = (ms = Date.now()) => { const d = new Date(ms); return monthKey(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 15)); };

const NEW_DAYS = 30;
export const isNewEntry = (createdAt, nowMs = Date.now()) => {
  const t = Date.parse(createdAt || "");
  return Number.isFinite(t) && nowMs - t < NEW_DAYS * 86_400_000 && t <= nowMs + 60_000;
};

// Featured is shown as such (labelled), in its own row; it never changes the order of the
// regular results. Verified: the admin checked the business, or its owner passed a claim.
export function featuredActive(promo, nowMs = Date.now()) {
  if (!promo?.featured) return false;
  const until = Date.parse(promo.featuredUntil || "");
  return !promo.featuredUntil || (Number.isFinite(until) && until > nowMs);
}

export function withBadges(entries, promotions = {}, nowMs = Date.now()) {
  return entries.map((e) => {
    const promo = promotions[e.key];
    return { ...e, featured: featuredActive(promo, nowMs), verified: promo?.verified === true || (e.kind === "listing" && e.claimed), isNew: isNewEntry(e.createdAt, nowMs) };
  });
}

// ---- Seasonal collections -----------------------------------------------------------

export const COLLECTION_STATUSES = ["PUBLISHED", "DRAFT"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseCollection(input) {
  const src = input && typeof input === "object" ? input : {};
  const errors = [];
  const title = clean(src.title, 90);
  if (title.length < 3) errors.push("Enter a title.");
  const slug = clean(src.slug, 60) ? slugify(src.slug) : slugify(title);
  if (!listingSlugValid(slug)) errors.push("The page address must be 3–60 lowercase letters, numbers or dashes.");
  const categories = [...new Set((Array.isArray(src.categories) ? src.categories : []).filter(isCategory))].slice(0, 8);
  if (!categories.length) errors.push("Pick at least one category.");
  const cs = clean(src.citySlug, 60);
  const city = cs ? slugify(cs) : "";
  const startsOn = clean(src.startsOn, 10);
  const endsOn = clean(src.endsOn, 10);
  if (startsOn && !DATE.test(startsOn)) errors.push("Enter the start date as YYYY-MM-DD.");
  if (endsOn && !DATE.test(endsOn)) errors.push("Enter the end date as YYYY-MM-DD.");
  if (startsOn && endsOn && endsOn < startsOn) errors.push("The end date is before the start date.");
  return {
    errors,
    collection: { title, slug, intro: clean(src.intro, 600), categories, citySlug: city, startsOn, endsOn, status: src.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT" },
  };
}

// Dates are calendar days (YYYY-MM-DD, Perry time is close enough to UTC for a season).
export function collectionActive(c, today = new Date().toISOString().slice(0, 10)) {
  return c?.status === "PUBLISHED" && (!c.startsOn || c.startsOn <= today) && (!c.endsOn || c.endsOn >= today);
}

export function collectionEntries(c, entries) {
  const cats = new Set(c?.categories || []);
  return entries.filter((e) => cats.has(e.category) && (!c.citySlug || e.citySlug === c.citySlug));
}
