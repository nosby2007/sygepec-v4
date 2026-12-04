import "server-only";
import { commitWrites, createWrite, deleteWrite, getDocument, isConflict, queryCollection, replaceWrite, TAX_TENANT } from "@/lib/firebase";
import { publishedBusinesses } from "@/lib/business-booking";
import { listingSlugValid, mergeEntries, parseListing, rankEntries } from "@/lib/directory-shared";

// The local business directory.
//
//   dirListings/{slug}   a business the general admin added from public facts. Shown as
//                        "unclaimed" until its owner claims it (phase 2) and, once linked to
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

const KEYS = ["tenantId", "slug", "name", "category", "tagline", "description", "phone", "website", "address", "city", "state", "zip", "hours", "status", "claimStatus", "linkedBusinessId", "source", "createdBy", "createdAt", "updatedBy", "updatedAt"];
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
export async function directoryEntries() {
  const [profiles, listings] = await Promise.all([publishedBusinesses(), publicListings()]);
  return rankEntries(mergeEntries(profiles, listings));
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
      const data = { ...listing, tenantId: TAX_TENANT, claimStatus: "UNCLAIMED", linkedBusinessId: null, source: "ADMIN", createdBy: by, createdAt: now, updatedBy: by, updatedAt: now };
      await commitWrites([createWrite(`dirListings/${listing.slug}`, data)], session.idToken);
      return { slug: listing.slug };
    }
    const existing = await getListing(session, currentSlug);
    if (!existing) throw new DirectoryError("This listing no longer exists.", 404);
    const data = {
      ...listing, tenantId: TAX_TENANT, claimStatus: existing.claimStatus || "UNCLAIMED", linkedBusinessId: existing.linkedBusinessId || null,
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
