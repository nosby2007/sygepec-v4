// Turns a business's own records into what its website shows, and into structured data for
// search engines. Pure: the records are read by lib/website-data.js. Nothing is invented: an
// empty field stays empty and the templates leave it out.
import { addressLine, mediaUrl, money, publicWebsite, WEEK } from "@/lib/business-display";
import { displayCity } from "@/lib/directory-shared";
import { countryInfo, countryOf, currencyOf, isUs, placeLine, regionName } from "@/lib/regions";
import { zonedParts, zoneLabel } from "@/lib/timezone";

// Countries where opening hours are usually written with AM and PM.
const TWELVE_HOUR = new Set(["US", "CA", "MX", "AU", "NZ", "GB", "IE", "AE", "SA", "QA", "NG", "GH", "KE", "SG", "HK"]);

export function clockFor(country) {
  if (!TWELVE_HOUR.has(country)) return (time) => time;
  return (time) => {
    const [h, m] = time.split(":").map(Number);
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  };
}

const windowsOf = (weekly, day) => weekly?.[day] || weekly?.[String(day)] || [];

export function openingHours(profile, now = new Date()) {
  const weekly = profile.booking?.weekly;
  const zone = profile.booking?.timeZone;
  // A business with no hours at all shows none, rather than "Closed" seven times.
  if (!WEEK.some(([day]) => windowsOf(weekly, day).length)) return null;
  const clock = clockFor(countryOf(profile));
  const today = zone ? zonedParts(now, zone) : null;
  const closedToday = Boolean(today && profile.booking?.closedDates?.includes(today.date));
  return {
    zone: zone ? zoneLabel(zone, now) : "",
    days: WEEK.map(([day, label]) => {
      const isToday = today?.weekday === day;
      const windows = isToday && closedToday ? [] : windowsOf(weekly, day);
      return { day, label, today: isToday, open: windows.length > 0, text: windows.length ? windows.map((w) => `${clock(w.start)} – ${clock(w.end)}`).join(", ") : "Closed" };
    }),
  };
}

const host = (url) => new URL(url).hostname.replace(/^www\./, "");

// Only public fields leave here: this object is sent to every visitor's browser.
export function websiteView({ profile, services = [], staff = [], reviews = [], photos = [] }, now = new Date()) {
  const address = addressLine(profile);
  // Outside the US the country alone is not an address worth a map link.
  const placed = Boolean(profile.address || profile.city);
  const website = profile.website ? publicWebsite(profile.website) : null;
  const currency = currencyOf(profile);
  return {
    slug: profile.slug,
    name: profile.name,
    tagline: profile.tagline || "",
    description: profile.description || "",
    logo: mediaUrl(profile.logoPath),
    cover: mediaUrl(profile.coverPath),
    place: profile.city ? placeLine(displayCity(profile.city), profile.state, profile) : "",
    phone: profile.phone || "",
    phoneHref: profile.phone ? `tel:${profile.phone.replace(/[^\d+]/g, "")}` : "",
    email: profile.email || "",
    address: placed ? address : "",
    mapsUrl: placed ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : "",
    website: website ? { url: website, host: host(website) } : null,
    hours: openingHours(profile, now),
    currency,
    hour12: TWELVE_HOUR.has(countryOf(profile)),
    autoConfirm: profile.autoConfirm === true,
    bookable: profile.publicBooking === true && services.length > 0,
    bookHref: `/business/${profile.slug}/book`,
    services: services.map((s) => ({ id: s.id, name: s.name, description: s.description || "", priceCents: s.priceCents, price: money(s.priceCents, currency), durationMinutes: s.durationMinutes, image: mediaUrl(s.imagePath) })),
    photos: photos.map((p) => ({ id: p.id, caption: p.caption || "", url: mediaUrl(p.path) })),
    reviews: reviews.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment || "", name: r.displayName || "", service: r.serviceName || "" })),
    team: staff.map((p) => ({ id: p.id, name: p.name, title: p.title || "", bio: p.bio || "", serviceIds: p.serviceIds || [] })),
  };
}

// Whether a section has anything to show. The services section stays, so a visitor of a new
// business is told how to reach it.
export function sectionHasContent(id, view) {
  if (id === "gallery") return view.photos.length > 0;
  if (id === "about") return Boolean(view.description);
  if (id === "team") return view.team.length > 0;
  if (id === "reviews") return view.reviews.length > 0;
  if (id === "contact") return Boolean(view.phone || view.email || view.address || view.website || view.hours);
  return true;
}

const DAY_URL = { 0: "Sunday", 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday" };

// For search results: the tagline, then the description, cut at a word near 155 characters.
export function searchDescription(view) {
  const text = [view.tagline && (/[.!?]$/.test(view.tagline) ? view.tagline : `${view.tagline}.`), view.description].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  if (!text) return `Book with ${view.name} online.`;
  if (text.length <= 158) return text;
  return `${text.slice(0, 156).replace(/\s+\S*$/, "").replace(/[,;:.\s]+$/, "")}…`;
}

// schema.org LocalBusiness, only from what the owner entered. No rating: search engines do not
// accept ratings a business chose itself, and the featured reviews are a selection.
export function localBusinessLd(profile, view, site) {
  const abs = (path) => new URL(path, site).toString();
  const url = abs(`/business/${profile.slug}`);
  const images = [view.cover, ...view.photos.slice(0, 9).map((p) => p.url)].filter(Boolean).map(abs);
  const region = isUs(profile) ? profile.state : regionName(profile.state, profile);
  const hours = WEEK.flatMap(([day]) => windowsOf(profile.booking?.weekly, day).map((w) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: `https://schema.org/${DAY_URL[day]}`, opens: w.start, closes: w.end })));
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${url}#business`,
    name: profile.name,
    url,
    ...(profile.tagline ? { slogan: profile.tagline } : {}),
    ...(profile.description ? { description: profile.description } : {}),
    ...(view.logo ? { logo: abs(view.logo) } : {}),
    ...(images.length ? { image: images } : {}),
    ...(profile.phone ? { telephone: profile.phone } : {}),
    ...(profile.email ? { email: profile.email } : {}),
    ...(view.address ? { address: { "@type": "PostalAddress", ...(profile.address ? { streetAddress: profile.address } : {}), ...(profile.city ? { addressLocality: displayCity(profile.city) } : {}), ...(region ? { addressRegion: region } : {}), ...(profile.zip ? { postalCode: profile.zip } : {}), addressCountry: countryInfo(profile).code } } : {}),
    ...(hours.length ? { openingHoursSpecification: hours } : {}),
    ...(view.services.length ? {
      currenciesAccepted: view.currency,
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Services",
        itemListElement: view.services.slice(0, 50).map((s) => ({ "@type": "Offer", price: (s.priceCents / 100).toFixed(2), priceCurrency: view.currency, itemOffered: { "@type": "Service", name: s.name, ...(s.description ? { description: s.description } : {}) } })),
      },
    } : {}),
    ...(view.bookable ? { potentialAction: { "@type": "ReserveAction", target: abs(view.bookHref) } } : {}),
  };
}
