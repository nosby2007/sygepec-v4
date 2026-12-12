import "server-only";
import { publicServices } from "@/lib/business-booking";
import { mediaUrl } from "@/lib/business-display";
import { publicFeedback } from "@/lib/business-growth";
import { averageRating, exploreCountry, searchBusinesses, usefulShortcuts } from "@/lib/client-app";
import { cleanPoint, formatDistance, sortByDistance } from "@/lib/geo";
import { displayCity } from "@/lib/directory-shared";
import { SERVICE_CATEGORIES } from "@/lib/platform";
import { countryFromLanguages, placeLine } from "@/lib/regions";

const MAX_SHOWN = 60;

// The towns to suggest in the "Where" box, once each.
export const cityNames = (all) => [...new Set(all.map((b) => placeLine(displayCity(b.city), b.region, b.country)).filter(Boolean))].sort();

// The Explore list, ready to show: only public fields, no business position. Used by the
// page for its first render and by /api/client/explore once the browser has told us the
// country and position it keeps (Firebase Hosting does not forward those cookies).
export async function exploreList(all, { country = "", near = null, q = "", city = "", languages = "" } = {}) {
  const detected = countryFromLanguages(languages);
  const place = exploreCountry(all, { chosen: country, detected });
  const unit = place.country === "ALL" ? detected || "US" : place.country;
  const listed = await Promise.all(sortByDistance(place.businesses, cleanPoint(near)).slice(0, MAX_SHOWN).map(async (b) => {
    const [services, reviews] = await Promise.all([publicServices(b.businessId).catch(() => []), publicFeedback(b.businessId).catch(() => [])]);
    return { ...b, services: services.map((s) => s.name), rating: averageRating(reviews), reviews: reviews.length };
  }));
  return {
    country: place.country,
    options: place.options,
    shortcuts: usefulShortcuts(listed, SERVICE_CATEGORIES).map((s) => s.q),
    items: searchBusinesses(listed, q, city).map((b) => ({
      businessId: b.businessId,
      slug: b.slug,
      name: b.name,
      cover: b.coverPath ? mediaUrl(b.coverPath) : "",
      logo: b.logoPath ? mediaUrl(b.logoPath) : "",
      rating: b.rating || null,
      reviews: b.reviews,
      publicBooking: Boolean(b.publicBooking),
      distance: b.distanceKm != null ? formatDistance(b.distanceKm, unit) : "",
      place: placeLine(displayCity(b.city), b.region, b.country),
      tagline: b.tagline,
      services: b.services.slice(0, 3),
      line: [b.distanceKm != null ? formatDistance(b.distanceKm, unit) : "", b.tagline, placeLine(b.city, b.region, b.country)].filter(Boolean).join(" · ") || b.services.slice(0, 3).join(" · "),
    })),
  };
}
