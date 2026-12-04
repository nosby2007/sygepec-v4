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

export const cityLabel = (city, state) => [city, state].filter(Boolean).join(", ");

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

// Businesses that take bookings come first, then claimed profiles, then listings the
// admin added; alphabetical inside each group. No paid placement, no invented ranking.
export function rankEntries(entries) {
  const weight = (e) => (e.publicBooking ? 0 : e.claimed ? 1 : 2);
  return [...entries].sort((a, b) => weight(a) - weight(b) || a.name.localeCompare(b.name));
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
    city: p.city || "",
    state: p.state || "",
    citySlug: citySlug(p.city, p.state),
    href: `/business/${p.slug}`,
    logoPath: p.logoPath || null,
    publicBooking: p.publicBooking === true,
    claimed: true,
  };
}

export function listingEntry(l) {
  return {
    kind: "listing",
    id: l.id,
    name: l.name,
    tagline: l.tagline || "",
    category: isCategory(l.category) ? l.category : "",
    city: l.city || "",
    state: l.state || "",
    citySlug: citySlug(l.city, l.state),
    href: `/business/directory/listing/${l.slug}`,
    logoPath: null,
    publicBooking: false,
    claimed: false,
    phone: l.phone || "",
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
