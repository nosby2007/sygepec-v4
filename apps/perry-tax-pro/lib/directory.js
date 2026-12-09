import "server-only";
import { commitWrites, createWrite, deleteWrite, getDocument, isConflict, queryCollection, replaceWrite, TAX_TENANT } from "@/lib/firebase";
import { publishedBusinesses } from "@/lib/business-booking";
import { serviceToken } from "@/lib/service-identity";
import { listingSlugValid, mergeEntries, parseListing, rankEntries, withBadges } from "@/lib/directory-shared";

// The local business directory.
//
//   dirListings/{slug}   a business the general admin added from public facts. Shown as
//                        "unclaimed" until its owner claims it (lib/directory-claims.js) and, once linked to
//                        a published workspace, hidden in favour of that workspace page.
//
// Public reads go through Firestore rules without a token (PUBLISHED only); writes use the
// general admin's own token, and the rules check that role again.

export class DirectoryError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const KEYS = ["tenantId", "slug", "name", "category", "tagline", "description", "phone", "website", "address", "city", "state", "zip", "hours", "status", "claimStatus", "linkedBusinessId", "claimedAt", "claimedVia", "source", "createdBy", "createdAt", "updatedBy", "updatedAt"];
const pick = (doc) => Object.fromEntries(KEYS.map((k) => [k, doc[k] ?? null]));

function listingDto(doc) {
  if (!doc) return null;
  const { id, updateTime } = doc;
  return { ...pick(doc), id, updateTime };
}

export async function publicListings() {
  const rows = await queryCollection("dirListings", null, {
    filters: [["status", "EQUAL", "PUBLISHED"], ["tenantId", "EQUAL", TAX_TENANT]], limit: 1000,
  }).catch(() => []);
  return rows.map(listingDto);
}

export async function publicListing(slug) {
  if (!listingSlugValid(slug)) return null;
  const doc = await getDocument(`dirListings/${slug}`, null).catch(() => null);
  if (!doc || doc.status !== "PUBLISHED" || doc.tenantId !== TAX_TENANT) return null;
  return listingDto(doc);
}

// Everything the public pages show: business workspaces and admin listings in one ranked list.
// Each entry carries its badges (featured, verified, new); featured never changes the order.
export async function directoryEntries() {
  const [profiles, listings, promotions, signals] = await Promise.all([publishedBusinesses(), publicListings(), promotionsMap(), rankingSignals()]);
  return withBadges(rankEntries(mergeEntries(profiles, listings), signals), promotions);
}

// What the ranking reads, per business: star ratings (all of them, as numbers only: no
// review text leaves the business) and visits booked in the last 90 days. Server identity;
// kept 10 minutes in memory so the public pages stay fast.
const SIGNALS_TTL = 10 * 60_000;
let signalsCache = { at: 0, value: {} };
export async function rankingSignals(nowMs = Date.now()) {
  if (nowMs - signalsCache.at < SIGNALS_TTL) return signalsCache.value;
  const token = await serviceToken().catch(() => null);
  if (!token) return {};
  const since = new Date(nowMs - 90 * 86_400_000).toISOString();
  const [feedback, bookings] = await Promise.all([
    queryCollection("bizFeedback", token, { filters: [["tenantId", "EQUAL", TAX_TENANT]], limit: 10000 }).catch(() => []),
    queryCollection("bizBookings", token, { filters: [["createdAt", "GREATER_THAN_OR_EQUAL", since]], limit: 10000 }).catch(() => []),
  ]);
  const out = {};
  const at = (businessId) => (out[`b_${businessId}`] ||= { reviews: 0, rating: 0, bookings90: 0, sum: 0 });
  for (const f of feedback) {
    if (!f.businessId || !Number.isInteger(f.rating)) continue;
    const s = at(f.businessId);
    s.reviews += 1;
    s.sum += f.rating;
  }
  for (const b of bookings) {
    if (b.tenantId !== TAX_TENANT || !b.businessId || b.status === "CANCELLED") continue;
    at(b.businessId).bookings90 += 1;
  }
  for (const s of Object.values(out)) {
    s.rating = s.reviews ? s.sum / s.reviews : 0;
    delete s.sum;
  }
  signalsCache = { at: nowMs, value: out };
  return out;
}

// dirPromotions is server-only (lib/directory-promo.js); read with the server identity.
export async function promotionsMap() {
  const token = await serviceToken().catch(() => null);
  if (!token) return {};
  const rows = await queryCollection("dirPromotions", token, { filters: [["tenantId", "EQUAL", TAX_TENANT]], limit: 1000 }).catch(() => []);
  return Object.fromEntries(rows.map(({ id, createTime: _c, updateTime: _u, ...data }) => [id, data]));
}

// ---- General admin -------------------------------------------------------------------

export async function listAllListings(session) {
  const rows = await queryCollection("dirListings", session.idToken, { filters: [["tenantId", "EQUAL", TAX_TENANT]], limit: 1000 });
  return rows.map(listingDto).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getListing(session, slug) {
  if (!listingSlugValid(slug)) return null;
  return listingDto(await getDocument(`dirListings/${slug}`, session.idToken));
}

// Creates a listing, or updates the one stored at `currentSlug`. The slug is the document
// ID, so a taken address fails the commit instead of creating a duplicate page.
export async function saveListing(session, currentSlug, input) {
  const { errors, listing } = parseListing(input);
  if (errors.length) throw new DirectoryError(errors.join(" "));
  const now = new Date().toISOString();
  const by = session.uid;
  try {
    if (!currentSlug) {
      const data = { ...listing, tenantId: TAX_TENANT, claimStatus: "UNCLAIMED", linkedBusinessId: null, claimedAt: null, claimedVia: null, source: "ADMIN", createdBy: by, createdAt: now, updatedBy: by, updatedAt: now };
      await commitWrites([createWrite(`dirListings/${listing.slug}`, data)], session.idToken);
      return { slug: listing.slug };
    }
    const existing = await getListing(session, currentSlug);
    if (!existing) throw new DirectoryError("This listing no longer exists.", 404);
    const data = {
      ...listing, tenantId: TAX_TENANT, claimStatus: existing.claimStatus || "UNCLAIMED", linkedBusinessId: existing.linkedBusinessId || null, claimedAt: existing.claimedAt || null, claimedVia: existing.claimedVia || null,
      source: existing.source || "ADMIN", createdBy: existing.createdBy || by, createdAt: existing.createdAt || now, updatedBy: by, updatedAt: now,
    };
    const writes = listing.slug === currentSlug
      ? [replaceWrite(`dirListings/${currentSlug}`, data, existing.updateTime)]
      : [createWrite(`dirListings/${listing.slug}`, data), deleteWrite(`dirListings/${currentSlug}`)];
    await commitWrites(writes, session.idToken);
    return { slug: listing.slug };
  } catch (error) {
    if (error instanceof DirectoryError) throw error;
    if (isConflict(error)) throw new DirectoryError(currentSlug ? "This listing changed or that page address is taken. Reload and try again." : "Another listing already uses that page address. Change the address.", 409);
    throw error;
  }
}

// Removing a listing (for example at the owner's request) deletes it outright.
export async function deleteListing(session, slug) {
  if (!listingSlugValid(slug)) throw new DirectoryError("Unknown listing.", 404);
  await commitWrites([deleteWrite(`dirListings/${slug}`)], session.idToken);
  return { ok: true };
}

// Undoes an approved claim (wrong owner, business sold): the listing is unclaimed again
// and no longer linked to the workspace. The admin's own token; rules check the role.
export async function releaseClaim(session, slug) {
  const existing = await getListing(session, slug);
  if (!existing) throw new DirectoryError("This listing no longer exists.", 404);
  const { id: _id, updateTime, ...rest } = existing;
  const data = { ...rest, claimStatus: "UNCLAIMED", linkedBusinessId: null, claimedAt: null, claimedVia: null, updatedBy: session.uid, updatedAt: new Date().toISOString() };
  try {
    await commitWrites([replaceWrite(`dirListings/${slug}`, data, updateTime)], session.idToken);
  } catch (error) {
    if (isConflict(error)) throw new DirectoryError("This listing changed. Reload and try again.", 409);
    throw error;
  }
  return { ok: true };
}