import { publishedBusinesses } from "@/lib/business-booking";
import { publicListings } from "@/lib/directory";
import { activeCollections } from "@/lib/directory-promo";
import { directoryIndex, mergeEntries } from "@/lib/directory-shared";
import { mediaUrl } from "@/lib/business-display";
import { publicEntries } from "@/lib/cms";
import { SOFTWARE_SERVICES } from "@/lib/software-services";
import { platformVisibility } from "@/lib/platform-visibility";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";
const url = (path) => new URL(path, SITE).toString();
const image = (path) => [url(path)];
const entryImages = (entry, fallback) => image(entry.imagePath ? mediaUrl(entry.imagePath) : fallback);

export const dynamic = "force-dynamic";

// Public, indexable pages only: no portal, admin, API or private booking links.
export default async function sitemap() {
  const [services, posts, pages, team, updates, businesses] = await Promise.all([
    publicEntries("SERVICE"), publicEntries("POST"), publicEntries("PAGE"), publicEntries("TEAM"), publicEntries("UPDATE"), publishedBusinesses(),
  ]);
  // Directory: only cities, city/category pairs and listings that have content.
  const [listings, collections] = await Promise.all([publicListings(), activeCollections()]);
  const linked = new Set(businesses.map((b) => b.businessId));
  const dirIndex = directoryIndex(mergeEntries(businesses, listings));
  const fixed = [
    { path: "/", changeFrequency: "weekly", priority: 1, images: image("/photos/consult.jpg") },
    { path: "/tax", changeFrequency: "weekly", priority: 1, images: image("/photos/consult.jpg") },
    { path: "/training", changeFrequency: "monthly", priority: 0.7, images: image("/photos/paperwork.jpg") },
    { path: "/compliance", changeFrequency: "monthly", priority: 0.7, images: image("/photos/paperwork.jpg") },
    { path: "/software", changeFrequency: "monthly", priority: 0.8, images: image("/photos/consult.jpg") },
    ...SOFTWARE_SERVICES.map((s) => ({ path: `/software/${s.slug}`, changeFrequency: "monthly", priority: 0.7, images: image("/photos/consult.jpg") })),
    { path: "/services", changeFrequency: "monthly", priority: 0.9, images: image("/photos/family.jpg") },
    { path: "/blog", changeFrequency: "weekly", priority: 0.8, images: image("/photos/paperwork.jpg") },
    { path: "/estimator", changeFrequency: "monthly", priority: 0.8, images: image("/photos/paperwork.jpg") },
    { path: "/business", changeFrequency: "monthly", priority: 0.9, images: image("/photos/shop.jpg") },
    { path: "/business/directory", changeFrequency: "weekly", priority: 0.8, images: image("/photos/owner.jpg") },
    { path: "/contact", changeFrequency: "monthly", priority: 0.7, images: image("/photos/consult.jpg") },
  ];
  const v = await platformVisibility();
  if (v.ehr) fixed.push({ path: "/ehr", changeFrequency: "monthly", priority: 0.6, images: image("/photos/consult.jpg") });
  if (v.find) fixed.push({ path: "/find", changeFrequency: "weekly", priority: 0.6, images: image("/photos/owner.jpg") });
  if (team.length) fixed.push({ path: "/team", changeFrequency: "monthly", priority: 0.6, images: image("/photos/consult.jpg") });
  if (updates.length) fixed.push({ path: "/updates", changeFrequency: "weekly", priority: 0.7, images: image("/photos/paperwork.jpg") });
  return [
    ...fixed.map(({ path, ...entry }) => ({ url: url(path), ...entry })),
    ...pages.filter((p) => p.slug !== "contact").map((p) => ({ url: url(`/${p.slug}`), lastModified: p.updatedAt, changeFrequency: "monthly", priority: 0.6, images: entryImages(p, "/photos/consult.jpg") })),
    ...services.map((s) => ({ url: url(`/services/${s.slug}`), lastModified: s.updatedAt, changeFrequency: "monthly", priority: 0.8, images: entryImages(s, "/photos/family.jpg") })),
    ...posts.map((p) => ({ url: url(`/blog/${p.slug}`), lastModified: p.updatedAt, changeFrequency: "monthly", priority: 0.7, images: entryImages(p, "/photos/paperwork.jpg") })),
    ...dirIndex.cities.map((c) => ({ url: url(`/business/directory/${c.slug}`), changeFrequency: "weekly", priority: 0.7 })),
    ...dirIndex.pairs.map((p) => ({ url: url(`/business/directory/${p.city}/${p.category}`), changeFrequency: "weekly", priority: 0.7 })),
    ...collections.map((c) => ({ url: url(`/business/directory/collections/${c.slug}`), lastModified: c.updatedAt || undefined, changeFrequency: "weekly", priority: 0.6 })),
    // A listing linked to its owner's published page redirects there, so only the page is listed.
    ...listings.filter((l) => !(l.linkedBusinessId && linked.has(l.linkedBusinessId))).map((l) => ({ url: url(`/business/directory/listing/${l.slug}`), lastModified: l.updatedAt || undefined, changeFrequency: "monthly", priority: 0.5 })),
    ...businesses.map((b) => ({ url: url(`/business/${b.slug}`), lastModified: b.updatedAt || b.createdAt || undefined, changeFrequency: "weekly", priority: 0.7, images: image(b.coverPath ? mediaUrl(b.coverPath) : "/photos/owner.jpg") })),
  ];
}
