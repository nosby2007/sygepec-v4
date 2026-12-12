import "server-only";
import crypto from "node:crypto";
import { audit } from "@/lib/audit";
import { BusinessError, getOwnProfile } from "@/lib/business-booking";
import { getEntitlement } from "@/lib/entitlements";
import { commitWrites, createWrite, getDocument, isConflict, replaceWrite, TAX_TENANT } from "@/lib/firebase";
import { safeId } from "@/lib/security";
import { serviceToken } from "@/lib/service-identity";
import { upgradeMessage } from "@/lib/plans";
import { capabilityProblem, WEBSITE_CAPABILITIES, websiteCapabilities } from "@/lib/website-capabilities";
import { defaultConfig, normalizeConfig, parseWebsiteConfig, sameConfig } from "@/lib/website-config";

// Website Studio storage.
//
//   bizWebsites/{businessId}   { draft, published, revision, publishedAt, publishedByName,
//                                history: the last HISTORY_MAX published versions }
//
// Server-only, like taxBilling and guestLinks: no client rule matches the collection, so
// every client read or write is denied (tested in firebase/test/rules.test.mjs) and the rules
// do not grow. The server identity bypasses the rules, so each function below works on the
// signed-in owner's own uid and never takes a business ID from a request.
//
// Whether the page is public at all stays bizProfiles.status, checked by resolveBusiness().
export const HISTORY_MAX = 10;

const read = async (businessId) => {
  const id = safeId(businessId);
  if (!id) return null;
  const row = await getDocument(`bizWebsites/${id}`, await serviceToken());
  return row && row.businessId === id && row.tenantId === TAX_TENANT ? row : null;
};

// What visitors see: the published design only, never the draft. A business that never opened
// the Studio, or a failed read, gets the default design.
export async function publicWebsiteConfig(businessId) {
  const row = await read(businessId).catch(() => null);
  return row?.published ? normalizeConfig(row.published) : defaultConfig();
}

function stateOf(row) {
  const published = row?.published ? normalizeConfig(row.published) : null;
  const live = published || defaultConfig();
  const draft = row?.draft ? normalizeConfig(row.draft) : live;
  return {
    draft,
    live,
    everPublished: Boolean(published),
    changed: !sameConfig(draft, live),
    publishedAt: row?.publishedAt || null,
    publishedByName: row?.publishedByName || null,
    history: (row?.history || []).map(({ id, at, byName, revision, config }) => ({ id, at, byName, revision, template: normalizeConfig(config).template })),
    // Sent back with every change, so two open tabs cannot overwrite each other unseen.
    version: row?.updateTime || null,
  };
}

export async function getWebsite(session) {
  const [row, entitlement] = await Promise.all([read(session.uid), getEntitlement(session.uid)]);
  return { ...stateOf(row), capabilities: websiteCapabilities(entitlement) };
}

const CHANGED = "Your website was changed in another window. Reload the page to see the latest version.";

// Runs one change on the owner's document: `change(row, state)` returns the fields to write.
async function update(session, version, change) {
  const [row, profile, entitlement] = await Promise.all([read(session.uid), getOwnProfile(session), getEntitlement(session.uid)]);
  if (!profile) throw new BusinessError("Save your business profile first.");
  if ((row?.updateTime || null) !== (version || null)) throw new BusinessError(CHANGED, 409);
  const state = stateOf(row);
  const capabilities = websiteCapabilities(entitlement);
  const fields = change(row, state, capabilities);
  const problem = capabilityProblem(capabilities, fields.draft, state.live);
  if (problem) throw new BusinessError(problem, 402);
  const now = new Date().toISOString();
  const { id: _i, createTime: _c, updateTime: _u, ...current } = row || {};
  const doc = { createdAt: now, published: null, history: [], revision: 0, ...current, ...fields, tenantId: TAX_TENANT, businessId: session.uid, updatedAt: now };
  const path = `bizWebsites/${session.uid}`;
  try {
    await commitWrites([row ? replaceWrite(path, doc, row.updateTime) : createWrite(path, doc)], await serviceToken());
  } catch (error) {
    if (isConflict(error)) throw new BusinessError(CHANGED, 409);
    throw error;
  }
  return { ...stateOf(await read(session.uid)), capabilities };
}

export async function saveDraft(session, { config, version }) {
  const parsed = parseWebsiteConfig(config);
  if (parsed.errors.length) throw new BusinessError(parsed.errors.join(" "));
  return update(session, version, () => ({ draft: parsed.config }));
}

// Only this makes a design public, and only the saved draft is published.
export async function publishWebsite(session, { version }) {
  const result = await update(session, version, (row, state) => {
    if (state.everPublished && !state.changed) throw new BusinessError("There is nothing new to publish.");
    const at = new Date().toISOString();
    const byName = String(session.name || session.email || "Owner").slice(0, 100);
    const revision = (row?.revision || 0) + 1;
    return {
      draft: state.draft,
      published: state.draft,
      revision,
      publishedAt: at,
      publishedByName: byName,
      history: [{ id: crypto.randomUUID(), at, byUid: session.uid, byName, revision, config: state.draft }, ...(row?.history || [])].slice(0, HISTORY_MAX),
    };
  });
  await audit(session, "WEBSITE_PUBLISHED", { target: `bizWebsites/${session.uid}`, details: { template: result.live.template } });
  return result;
}

// Puts an earlier version in the draft: the live one (no id), or one from the history. The
// public page does not change until the owner publishes.
export async function restoreWebsite(session, { version, historyId }) {
  return update(session, version, (row, state, capabilities) => {
    if (!historyId) return { draft: state.live };
    if (!capabilities.HISTORY) throw new BusinessError(upgradeMessage(WEBSITE_CAPABILITIES.HISTORY), 402);
    const entry = (row?.history || []).find((h) => h.id === historyId);
    if (!entry) throw new BusinessError("That version is no longer kept.", 404);
    return { draft: normalizeConfig(entry.config) };
  });
}
