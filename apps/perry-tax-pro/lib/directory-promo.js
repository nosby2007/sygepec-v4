import "server-only";
import { commitWrites, counterWrite, createWrite, deleteWrite, getDocument, isConflict, queryCollection, replaceWrite, TAX_TENANT } from "@/lib/firebase";
import { serviceToken } from "@/lib/service-identity";
import { DirectoryError, promotionsMap, publicListing } from "@/lib/directory";
import {
  collectionActive, listingSlugValid, monthKey, parseCollection, promoKeyValid, STAT_EVENTS,
} from "@/lib/directory-shared";

// Promotion tools of the directory. All three collections are server-only (no client rule
// allows them), written and read with the server identity:
//
//   dirPromotions/{key}         featured (until a date) and verified flags set by the general
//                               admin; "verified" is also set when an owner's claim passes.
//   dirStats/{key}_{yyyymm}     monthly counts per entry: page views and clicks on call,
//                               directions, website and book. No visitor data is kept.
//   dirCollections/{slug}       seasonal pages ("Back to school braids") built from categories.
//
// Public pages read these on the server; a read failure just hides the extras.

const strip = ({ id: _i, createTime: _c, updateTime: _u, ...data }) => data;

export { promotionsMap };

export async function promotionFor(key) {
  if (!promoKeyValid(key)) return null;
  const token = await serviceToken().catch(() => null);
  return token ? getDocument(`dirPromotions/${key}`, token).catch(() => null) : null;
}

// General admin only (the route checks the role).
export async function savePromotion(session, key, input) {
  if (!promoKeyValid(key)) throw new DirectoryError("Unknown directory entry.", 404);
  const until = String(input?.featuredUntil || "").trim();
  if (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)) throw new DirectoryError("Enter the featured end date as YYYY-MM-DD.");
  const token = await serviceToken();
  const path = `dirPromotions/${key}`;
  const current = await getDocument(path, token);
  const data = {
    tenantId: TAX_TENANT, key, featured: input?.featured === true, featuredUntil: until ? `${until}T23:59:59.000Z` : null,
    verified: input?.verified === true, note: String(input?.note || "").trim().slice(0, 200), updatedBy: session.uid, updatedAt: new Date().toISOString(),
  };
  await commitWrites([current ? replaceWrite(path, data, current.updateTime) : createWrite(path, data)], token).catch((error) => {
    if (isConflict(error)) throw new DirectoryError("This entry changed. Reload and try again.", 409);
    throw error;
  });
  return data;
}

// ---- Stats -----------------------------------------------------------------------------

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;
export const looksLikeBot = (userAgent) => !userAgent || BOT.test(userAgent);

export async function recordEvent(key, event, nowMs = Date.now()) {
  if (!promoKeyValid(key) || !STAT_EVENTS.includes(event)) return;
  const token = await serviceToken().catch(() => null);
  if (!token) return;
  const month = monthKey(nowMs);
  await commitWrites([counterWrite(`dirStats/${key}_${month}`, { tenantId: TAX_TENANT, key, month }, event)], token).catch(() => null);
}

// A click reported by a visitor's browser only counts for an entry that is public.
export async function publicEntryExists(key) {
  if (!promoKeyValid(key)) return false;
  if (key.startsWith("l_")) return Boolean(await publicListing(key.slice(2)));
  const profile = await getDocument(`bizProfiles/${key.slice(2)}`, null).catch(() => null);
  return profile?.status === "PUBLISHED" && profile.tenantId === TAX_TENANT;
}

export async function statsFor(keys, months) {
  const token = await serviceToken().catch(() => null);
  const empty = () => Object.fromEntries(STAT_EVENTS.map((e) => [e, 0]));
  const out = Object.fromEntries(months.map((m) => [m, empty()]));
  if (!token) return out;
  const docs = await Promise.all(keys.filter(promoKeyValid).flatMap((k) => months.map((m) => getDocument(`dirStats/${k}_${m}`, token).catch(() => null))));
  for (const d of docs.filter(Boolean)) for (const e of STAT_EVENTS) out[d.month][e] += Number(d[e] || 0);
  return out;
}

// ---- Seasonal collections --------------------------------------------------------------

export async function listCollections() {
  const token = await serviceToken().catch(() => null);
  if (!token) return [];
  const rows = await queryCollection("dirCollections", token, { filters: [["tenantId", "EQUAL", TAX_TENANT]], limit: 200 }).catch(() => []);
  return rows.map((r) => ({ ...strip(r), slug: r.id, updateTime: r.updateTime })).sort((a, b) => String(b.startsOn || "").localeCompare(String(a.startsOn || "")) || a.title.localeCompare(b.title));
}

export async function activeCollections(today) {
  return (await listCollections()).filter((c) => collectionActive(c, today));
}

export async function getCollection(slug) {
  if (!listingSlugValid(slug)) return null;
  const token = await serviceToken().catch(() => null);
  if (!token) return null;
  const doc = await getDocument(`dirCollections/${slug}`, token).catch(() => null);
  return doc && doc.tenantId === TAX_TENANT ? { ...strip(doc), slug: doc.id, updateTime: doc.updateTime } : null;
}

export async function saveCollection(session, currentSlug, input) {
  const { errors, collection } = parseCollection(input);
  if (errors.length) throw new DirectoryError(errors.join(" "));
  const token = await serviceToken();
  const now = new Date().toISOString();
  const existing = currentSlug ? await getCollection(currentSlug) : null;
  if (currentSlug && !existing) throw new DirectoryError("This collection no longer exists.", 404);
  const data = { ...collection, tenantId: TAX_TENANT, createdBy: existing?.createdBy || session.uid, createdAt: existing?.createdAt || now, updatedBy: session.uid, updatedAt: now };
  const writes = !existing
    ? [createWrite(`dirCollections/${collection.slug}`, data)]
    : collection.slug === currentSlug
      ? [replaceWrite(`dirCollections/${currentSlug}`, data, existing.updateTime)]
      : [createWrite(`dirCollections/${collection.slug}`, data), deleteWrite(`dirCollections/${currentSlug}`)];
  try {
    await commitWrites(writes, token);
  } catch (error) {
    if (isConflict(error)) throw new DirectoryError("That page address is taken, or the collection changed. Reload and try again.", 409);
    throw error;
  }
  return { slug: collection.slug };
}

export async function deleteCollection(slug) {
  if (!listingSlugValid(slug)) throw new DirectoryError("Unknown collection.", 404);
  await commitWrites([deleteWrite(`dirCollections/${slug}`)], await serviceToken());
  return { ok: true };
}
