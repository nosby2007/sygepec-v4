// Local service pages for /find. Pure functions only, so they run in tests and on the
// server alike.
//
// A category page (/find/box-braids) and a category-in-a-town page
// (/find/box-braids/perry-ga) exist only while at least one published business belongs
// to them. Search engines treat empty, mass-produced pages as spam ("doorway pages"),
// and visitors should never land on an empty list.
//
// A business belongs to a category when:
//   - the category has keywords and one of them appears in the business's own words
//     (name, tagline, description), and its industry is one the category accepts
//     (or the industry is not known); or
//   - the category has no keywords and the business's industry is one it accepts.
// Nothing is guessed beyond what the owner wrote and chose at sign-up.

// schemaType: the most precise schema.org LocalBusiness subtype that fits every
// business in the category. When unsure, LocalBusiness.
export const FIND_CATEGORIES = [
  { slug: "box-braids", label: "Box braids", plural: "box braid stylists", one: "box braid stylist", industries: ["BEAUTY"], keywords: ["braid", "knotless", "cornrow"], schemaType: "HairSalon", icon: "sparkle" },
  { slug: "hair-salons", label: "Hair salons and barbers", plural: "hair salons and barbers", one: "hair salon or barber", industries: ["BEAUTY"], keywords: ["hair", "salon", "barber", "braid", "loc", "wig", "weave", "stylist"], schemaType: "HairSalon", icon: "sparkle" },
  { slug: "beauty", label: "Beauty and nails", plural: "beauty and nail businesses", one: "beauty or nail business", industries: ["BEAUTY"], keywords: [], schemaType: "BeautySalon", icon: "sparkle" },
  { slug: "auto-repair", label: "Auto repair and services", plural: "auto repair and service shops", one: "auto repair or service shop", industries: ["AUTO"], keywords: [], schemaType: "AutomotiveBusiness", icon: "car" },
  { slug: "home-care", label: "Home care", plural: "home care providers", one: "home care provider", industries: ["WELLNESS", "PROFESSIONAL", "OTHER"], keywords: ["home care", "homecare", "caregiver", "in-home", "home health", "senior care", "elder care", "sitter"], schemaType: "LocalBusiness", icon: "heart" },
  { slug: "wound-care", label: "Wound care", plural: "wound care providers", one: "wound care provider", industries: ["WELLNESS", "PROFESSIONAL", "OTHER"], keywords: ["wound"], schemaType: "LocalBusiness", icon: "shield" },
  { slug: "health-wellness", label: "Health and wellness", plural: "health and wellness providers", one: "health and wellness provider", industries: ["WELLNESS"], keywords: [], schemaType: "HealthAndBeautyBusiness", icon: "heart" },
  { slug: "fitness", label: "Fitness and coaching", plural: "fitness coaches and gyms", one: "fitness coach or gym", industries: ["FITNESS"], keywords: [], schemaType: "SportsActivityLocation", icon: "heart" },
  { slug: "cleaning", label: "Cleaning", plural: "cleaning services", one: "cleaning service", industries: ["CLEANING"], keywords: [], schemaType: "LocalBusiness", icon: "refresh" },
  { slug: "home-services", label: "Home services and repairs", plural: "home service and repair businesses", one: "home service or repair business", industries: ["HOME_SERVICES", "CONSTRUCTION"], keywords: [], schemaType: "HomeAndConstructionBusiness", icon: "home" },
  { slug: "lawn-care", label: "Lawn care and landscaping", plural: "lawn care and landscaping businesses", one: "lawn care or landscaping business", industries: ["LANDSCAPING"], keywords: [], schemaType: "HomeAndConstructionBusiness", icon: "home" },
  { slug: "food-catering", label: "Food, bakery and catering", plural: "food, bakery and catering businesses", one: "food, bakery or catering business", industries: ["FOOD"], keywords: [], schemaType: "FoodEstablishment", icon: "sparkle" },
  { slug: "events-photography", label: "Events, photo and video", plural: "event, photo and video businesses", one: "event, photo or video business", industries: ["EVENTS"], keywords: [], schemaType: "LocalBusiness", icon: "camera" },
  { slug: "tutoring", label: "Education and tutoring", plural: "tutors and education services", one: "tutor or education service", industries: ["EDUCATION"], keywords: [], schemaType: "EducationalOrganization", icon: "book" },
  { slug: "childcare", label: "Childcare", plural: "childcare providers", one: "childcare provider", industries: ["CHILDCARE"], keywords: [], schemaType: "ChildCare", icon: "heart" },
  { slug: "transport-delivery", label: "Transport and delivery", plural: "transport and delivery services", one: "transport or delivery service", industries: ["TRANSPORT"], keywords: [], schemaType: "LocalBusiness", icon: "send" },
  { slug: "tax-accounting", label: "Tax and accounting", plural: "tax and accounting services", one: "tax or accounting service", industries: ["PROFESSIONAL"], keywords: ["tax", "accounting", "bookkeeping", "cpa"], schemaType: "AccountingService", icon: "receipt" },
  { slug: "professional-services", label: "Professional services", plural: "professional service providers", one: "professional service provider", industries: ["PROFESSIONAL"], keywords: [], schemaType: "ProfessionalService", icon: "building" },
  { slug: "creative", label: "Design, media and creative", plural: "design, media and creative studios", one: "design, media or creative studio", industries: ["CREATIVE"], keywords: [], schemaType: "LocalBusiness", icon: "camera" },
  { slug: "retail", label: "Shops and retail", plural: "shops", one: "shop", industries: ["RETAIL"], keywords: [], schemaType: "Store", icon: "building" },
];

const BY_SLUG = new Map(FIND_CATEGORIES.map((c) => [c.slug, c]));
export const findCategory = (slug) => BY_SLUG.get(String(slug || "")) || null;

const lower = (s) => String(s || "").toLowerCase();
const wordsOf = (b) => lower(`${b.name} ${b.tagline} ${b.description}`);

// A keyword matches at a word start, so "loc" finds "locs" but not "local".
function hasKeyword(text, keyword) {
  const k = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z])${k}`).test(text);
}

export function belongsTo(business, category) {
  const industry = business.industry || null;
  const industryOk = !industry || category.industries.includes(industry);
  if (category.keywords.length) {
    const text = wordsOf(business);
    return industryOk && category.keywords.some((k) => hasKeyword(text, k));
  }
  return Boolean(industry) && category.industries.includes(industry);
}

export const categoriesOf = (business) => FIND_CATEGORIES.filter((c) => belongsTo(business, c));

// "Warner Robins", "ga" -> "warner-robins-ga". Accents are dropped, anything else that
// is not a letter or digit becomes one dash.
export function citySlug(city, state) {
  const base = `${city || ""} ${state || ""}`.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export const cityName = (b) => [b.city, String(b.state || "").toUpperCase()].filter(Boolean).join(", ");

// The pages that exist, from the published businesses that may be listed. Each
// category lists its towns, most providers first; empty ones are left out.
export function buildDirectory(businesses) {
  const categories = [];
  for (const category of FIND_CATEGORIES) {
    const members = businesses.filter((b) => belongsTo(b, category));
    if (!members.length) continue;
    const towns = new Map();
    for (const b of members) {
      if (!b.city) continue;
      const slug = citySlug(b.city, b.state);
      if (!slug) continue;
      const t = towns.get(slug) || { slug, name: cityName(b), businesses: [] };
      t.businesses.push(b);
      towns.set(slug, t);
    }
    const cities = [...towns.values()].sort((a, b) => b.businesses.length - a.businesses.length || a.name.localeCompare(b.name));
    categories.push({ ...category, businesses: members, cities });
  }
  return categories;
}

// One category page, or one town inside it. null when the page has no provider.
export function findPage(businesses, categorySlug, townSlug = null) {
  const category = findCategory(categorySlug);
  if (!category) return null;
  const entry = buildDirectory(businesses).find((c) => c.slug === category.slug);
  if (!entry) return null;
  if (!townSlug) return { category: entry, city: null, businesses: entry.businesses };
  const city = entry.cities.find((t) => t.slug === townSlug);
  return city ? { category: entry, city, businesses: city.businesses } : null;
}

// Every page for the sitemap: /find/<category> and /find/<category>/<town>.
export function findPaths(businesses) {
  const paths = [];
  for (const c of buildDirectory(businesses)) {
    paths.push(`/find/${c.slug}`);
    for (const t of c.cities) paths.push(`/find/${c.slug}/${t.slug}`);
  }
  return paths;
}

// Free-text search on /find: every word must appear in the business's words, its town
// or the names of its categories. Words are cut to their root ("braids" finds
// "braiding").
const root = (w) => (w.length > 5 ? w.replace(/(ing|es|s)$/, "") : w.replace(/s$/, ""));
export function searchBusinesses(businesses, q) {
  const words = lower(q).split(/\s+/).filter(Boolean);
  if (!words.length) return businesses;
  return businesses.filter((b) => {
    const text = `${wordsOf(b)} ${lower(b.city)} ${lower(b.state)} ${categoriesOf(b).map((c) => lower(`${c.label} ${c.plural}`)).join(" ")}`;
    return words.every((w) => text.includes(root(w)));
  });
}

// The schema.org type for one business: the most precise type among its categories.
// A keyword category comes first (box braids before beauty), then the rest in list order.
export function schemaTypeOf(business) {
  const cats = categoriesOf(business);
  const precise = cats.find((c) => c.keywords.length && c.schemaType !== "LocalBusiness") || cats.find((c) => c.schemaType !== "LocalBusiness");
  return precise ? precise.schemaType : "LocalBusiness";
}

// Opening hours for schema.org, from the weekly booking windows ({1: [{start, end}]}).
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export function openingHours(weekly) {
  if (!weekly || typeof weekly !== "object") return [];
  const out = [];
  for (let day = 0; day < 7; day += 1) {
    const windows = weekly[day] || weekly[String(day)] || [];
    for (const w of Array.isArray(windows) ? windows : []) {
      if (!/^\d{2}:\d{2}$/.test(w?.start || "") || !/^\d{2}:\d{2}$/.test(w?.end || "")) continue;
      out.push({ "@type": "OpeningHoursSpecification", dayOfWeek: `https://schema.org/${DAY_NAMES[day]}`, opens: w.start, closes: w.end });
    }
  }
  return out;
}

// The page titles and introductions. Only facts we hold: the number of providers and
// where they are. No ratings, rankings or claims.
export function pageCopy({ category, city, businesses }) {
  const n = businesses.length;
  const towns = category.cities.slice(0, 3).map((t) => t.name);
  const where = city ? city.name : towns.length > 1 ? `${towns.slice(0, -1).join("; ")} and ${towns[towns.length - 1]}` : towns[0] || "";
  const title = city ? `${category.label} in ${city.name}` : `${category.label} near you`;
  const metaTitle = city ? `${category.label} in ${city.name}: book online` : `${category.label}${where ? ` in ${where}` : ""}: book online`;
  const count = `${n} local ${n === 1 ? category.one : category.plural}`;
  const intro = city
    ? `${count} in ${city.name}, listed on InnovaCare. See their services and hours, then book online where the business offers it.`
    : `${count}${where ? ` in ${where}` : ""}, listed on InnovaCare. Pick your town, see services and hours, then book online.`;
  return { title, metaTitle: metaTitle.slice(0, 70), description: intro.slice(0, 160), intro };
}
