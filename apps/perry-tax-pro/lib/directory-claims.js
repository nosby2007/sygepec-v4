import "server-only";
import crypto from "node:crypto";
import { commitWrites, createWrite, getDocument, isConflict, queryCollection, replaceWrite, setDocument, TAX_TENANT } from "@/lib/firebase";
import { serviceToken } from "@/lib/service-identity";
import { limitAttempts } from "@/lib/rate-limit";
import { maskPhone, sendSms, toE164, twilioSmsConfigured } from "@/lib/twilio";
import { mailerConfigured, sendEmail } from "@/lib/mailer";
import { DirectoryError, publicListing } from "@/lib/directory";
import { claimId, listingSlugValid, parseClaim, promoKey } from "@/lib/directory-shared";
import { safeId } from "@/lib/security";

// Verified claims of admin-added listings.
//
//   dirClaims/{slug}__{uid}   one claim per person per listing. Server-only: written and read
//                             with the server identity (rules deny everyone else), so every
//                             function here checks who is asking first.
//
// Two ways to verify:
//   SMS     a 6-digit code sent to the phone printed on the listing. Knowing it proves the
//           claimant answers the business line. 15 minutes, 5 tries, then ask again.
//   REVIEW  the claimant gives a registration/license number or a note; the general admin
//           checks it and approves or rejects from /admin/directory/claims.
// An approved claim marks the listing CLAIMED and links it to the claimant's workspace
// (linkedBusinessId = their uid), so their own page replaces the listing once published.

const CODE_TTL_MS = 15 * 60_000;
const MAX_TRIES = 5;
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";

function codeHash(id, code) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new DirectoryError("Verification is not available right now.", 503);
  return crypto.createHmac("sha256", secret).update(`dir-claim:${id}:${code}`).digest("hex");
}

const sameHash = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

function claimDto(doc) {
  if (!doc) return null;
  const { codeHash: _h, createTime: _c, ...rest } = doc;
  return rest;
}

// Whether the listing's phone can receive a code, for the claim page.
export function smsTarget(listing) {
  if (!twilioSmsConfigured()) return null;
  const e164 = toE164(listing?.phone || "");
  return e164 ? { e164, masked: maskPhone(e164) } : null;
}

async function claimable(slug) {
  if (!listingSlugValid(slug)) throw new DirectoryError("Unknown listing.", 404);
  const listing = await publicListing(slug);
  if (!listing) throw new DirectoryError("This listing is not available.", 404);
  if (listing.claimStatus === "CLAIMED") throw new DirectoryError("This listing has already been claimed. If you are the owner, contact us.", 409);
  return listing;
}

function requireBusiness(session) {
  if (!session?.uid || session.role !== "CLIENT" || session.accountType !== "BUSINESS") throw new DirectoryError("Sign in with a business account to claim a listing.", 401);
}

export async function startClaim(session, slug, input) {
  requireBusiness(session);
  const listing = await claimable(slug);
  const { errors, claim } = parseClaim(input);
  if (errors.length) throw new DirectoryError(errors.join(" "));
  await limitAttempts(session.uid, "dir-claim", { limit: 6, seconds: 3600 });
  const token = await serviceToken();
  const id = claimId(slug, session.uid);
  const existing = await getDocument(`dirClaims/${id}`, token);
  if (existing?.status === "APPROVED") throw new DirectoryError("You already own this listing.", 409);
  const now = new Date();
  const base = {
    tenantId: TAX_TENANT, listingSlug: slug, listingName: listing.name, claimantUid: session.uid,
    claimantName: String(session.name || "").slice(0, 100), claimantEmail: String(session.email || "").slice(0, 254),
    ...claim, attempts: 0, codeHash: null, codeExpiresAt: null, sentTo: null,
    createdAt: existing?.createdAt || now.toISOString(), updatedAt: now.toISOString(), decidedBy: null, decidedAt: null, decisionNote: "",
  };
  let sms = null;
  if (claim.method === "SMS") {
    sms = smsTarget(listing);
    if (!sms) throw new DirectoryError("A code cannot be sent to this listing's phone. Choose verification by document instead.");
    // A separate, tighter limit per listing so nobody can flood the business's phone.
    await limitAttempts(slug, "dir-claim-sms", { limit: 4, seconds: 3600 });
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
    Object.assign(base, { status: "CODE_SENT", codeHash: codeHash(id, code), codeExpiresAt: new Date(now.getTime() + CODE_TTL_MS).toISOString(), sentTo: sms.masked });
    await setDocument(`dirClaims/${id}`, base, token);
    try {
      await sendSms({ to: sms.e164, body: `InnovaTax: ${code} is the code to claim "${listing.name}" in the local directory. It expires in 15 minutes. If you didn't ask for it, ignore this message.` });
    } catch {
      throw new DirectoryError("The code could not be sent. Try again in a few minutes, or choose verification by document.", 503);
    }
    return { id, status: "CODE_SENT", sentTo: sms.masked };
  }
  await setDocument(`dirClaims/${id}`, { ...base, status: "PENDING" }, token);
  return { id, status: "PENDING" };
}

export async function verifyClaimCode(session, slug, rawCode) {
  requireBusiness(session);
  await claimable(slug);
  const code = String(rawCode || "").replace(/\D/g, "");
  if (code.length !== 6) throw new DirectoryError("Enter the 6-digit code.");
  const token = await serviceToken();
  const id = claimId(slug, session.uid);
  const claim = await getDocument(`dirClaims/${id}`, token);
  if (!claim || claim.status !== "CODE_SENT") throw new DirectoryError("Ask for a new code first.", 409);
  if (Date.parse(claim.codeExpiresAt) < Date.now()) throw new DirectoryError("This code has expired. Ask for a new one.", 410);
  if ((claim.attempts || 0) >= MAX_TRIES) throw new DirectoryError("Too many wrong codes. Ask for a new one.", 429);
  const { id: _i, createTime: _c, updateTime, ...data } = claim;
  try {
    // Count the try before comparing, with a precondition, so parallel guesses can't skip it.
    await commitWrites([replaceWrite(`dirClaims/${id}`, { ...data, attempts: (claim.attempts || 0) + 1, updatedAt: new Date().toISOString() }, updateTime)], token);
  } catch (error) {
    if (isConflict(error)) throw new DirectoryError("Please try again.", 409);
    throw error;
  }
  if (!sameHash(codeHash(id, code), claim.codeHash)) {
    const left = MAX_TRIES - (claim.attempts || 0) - 1;
    throw new DirectoryError(left > 0 ? `That code is not right. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many wrong codes. Ask for a new one.");
  }
  await approve(id, { by: session.uid, via: "SMS", note: "" }, token);
  return { ok: true, status: "APPROVED" };
}

// Marks the claim approved, the listing claimed and linked, and the owner's workspace as
// verified. Other open claims of the same listing are closed.
async function approve(id, { by, via, note }, token) {
  const claim = await getDocument(`dirClaims/${id}`, token);
  if (!claim) throw new DirectoryError("This claim no longer exists.", 404);
  const listing = await getDocument(`dirListings/${claim.listingSlug}`, token);
  if (!listing) throw new DirectoryError("This listing no longer exists.", 404);
  if (listing.claimStatus === "CLAIMED" && listing.linkedBusinessId !== claim.claimantUid) throw new DirectoryError("Another owner already holds this listing. Release it first.", 409);
  const now = new Date().toISOString();
  const { id: _l, createTime: _lc, updateTime: listingTime, ...listingData } = listing;
  const { id: _c, createTime: _cc, updateTime: claimTime, ...claimData } = claim;
  const promoPath = `dirPromotions/${promoKey("business", claim.claimantUid)}`;
  const promo = await getDocument(promoPath, token);
  const { id: _p, createTime: _pc, updateTime: promoTime, ...promoData } = promo || {};
  const writes = [
    replaceWrite(`dirListings/${claim.listingSlug}`, { ...listingData, claimStatus: "CLAIMED", linkedBusinessId: claim.claimantUid, claimedAt: now, claimedVia: via, updatedBy: by, updatedAt: now }, listingTime),
    replaceWrite(`dirClaims/${id}`, { ...claimData, status: "APPROVED", codeHash: null, decidedBy: by, decidedAt: now, decisionNote: note || "", updatedAt: now }, claimTime),
    promo
      ? replaceWrite(promoPath, { ...promoData, verified: true, updatedBy: by, updatedAt: now }, promoTime)
      : createWrite(promoPath, { tenantId: TAX_TENANT, key: promoKey("business", claim.claimantUid), featured: false, featuredUntil: null, verified: true, note: "", updatedBy: by, updatedAt: now }),
  ];
  try {
    await commitWrites(writes, token);
  } catch (error) {
    if (isConflict(error)) throw new DirectoryError("This listing or claim changed. Reload and try again.", 409);
    throw error;
  }
  const others = await queryCollection("dirClaims", token, { filters: [["tenantId", "EQUAL", TAX_TENANT], ["listingSlug", "EQUAL", claim.listingSlug]], limit: 50 }).catch(() => []);
  await Promise.all(others.filter((o) => o.id !== id && ["PENDING", "CODE_SENT"].includes(o.status)).map((o) => {
    const { id: oid, createTime: _x, updateTime: ot, ...od } = o;
    return commitWrites([replaceWrite(`dirClaims/${oid}`, { ...od, status: "REJECTED", codeHash: null, decidedBy: by, decidedAt: now, decisionNote: "Another owner was verified for this listing.", updatedAt: now }, ot)], token).catch(() => null);
  }));
  await notify(claim, "APPROVED", note);
}

async function notify(claim, status, note) {
  if (!mailerConfigured() || !claim.claimantEmail) return;
  const approved = status === "APPROVED";
  const text = approved
    ? `Hello ${claim.claimantName || ""},\n\nYour claim of "${claim.listingName}" in the InnovaTax local directory is approved.\n\nNext: open ${SITE}/portal/business/profile, check the details we imported from the listing, add photos and services, and publish. Your page then replaces the listing in the directory.\n\nYour directory stats and share link: ${SITE}/portal/business/directory`
    : `Hello ${claim.claimantName || ""},\n\nWe could not verify your claim of "${claim.listingName}" in the InnovaTax local directory.${note ? `\n\nReason: ${note}` : ""}\n\nYou can try again from the listing page, or reply to this email with proof that you own the business.`;
  await sendEmail({ to: claim.claimantEmail, subject: approved ? `Your claim of ${claim.listingName} is approved` : `About your claim of ${claim.listingName}`, text }).catch(() => null);
}

// ---- Claimant -------------------------------------------------------------------------

export async function myClaim(session, slug) {
  if (!session?.uid || !listingSlugValid(slug)) return null;
  const token = await serviceToken().catch(() => null);
  if (!token) return null;
  return claimDto(await getDocument(`dirClaims/${claimId(slug, session.uid)}`, token).catch(() => null));
}

export async function myClaims(session) {
  if (!session?.uid) return [];
  const token = await serviceToken().catch(() => null);
  if (!token) return [];
  const rows = await queryCollection("dirClaims", token, { filters: [["tenantId", "EQUAL", TAX_TENANT], ["claimantUid", "EQUAL", session.uid]], limit: 50 }).catch(() => []);
  return rows.map(claimDto).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

// Listings this owner holds, read with the server identity (hidden ones included).
export async function ownedListings(session) {
  if (!session?.uid) return [];
  const token = await serviceToken().catch(() => null);
  if (!token) return [];
  const rows = await queryCollection("dirListings", token, { filters: [["tenantId", "EQUAL", TAX_TENANT], ["linkedBusinessId", "EQUAL", session.uid]], limit: 20 }).catch(() => []);
  return rows.filter((l) => l.claimStatus === "CLAIMED");
}

// ---- General admin (the caller checks isGeneralAdmin) ---------------------------------

export async function listClaims() {
  const token = await serviceToken();
  const rows = await queryCollection("dirClaims", token, { filters: [["tenantId", "EQUAL", TAX_TENANT]], limit: 500 });
  const order = { PENDING: 0, CODE_SENT: 1, APPROVED: 2, REJECTED: 3 };
  return rows.map(claimDto).sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export async function decideClaim(session, rawId, decision, rawNote) {
  const id = safeId(rawId);
  if (!id || !id.includes("__")) throw new DirectoryError("Unknown claim.", 404);
  const note = String(rawNote || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 400);
  const token = await serviceToken();
  if (decision === "approve") {
    await approve(id, { by: session.uid, via: "REVIEW", note }, token);
    return { ok: true, status: "APPROVED" };
  }
  if (decision !== "reject") throw new DirectoryError("Choose approve or reject.");
  if (!note) throw new DirectoryError("Say why, so the claimant knows what to send.");
  const claim = await getDocument(`dirClaims/${id}`, token);
  if (!claim) throw new DirectoryError("This claim no longer exists.", 404);
  if (claim.status === "APPROVED") throw new DirectoryError("This claim is approved. Release the listing instead.", 409);
  const { id: _i, createTime: _c, updateTime, ...data } = claim;
  const now = new Date().toISOString();
  await commitWrites([replaceWrite(`dirClaims/${id}`, { ...data, status: "REJECTED", codeHash: null, decidedBy: session.uid, decidedAt: now, decisionNote: note, updatedAt: now }, updateTime)], token);
  await notify(claim, "REJECTED", note);
  return { ok: true, status: "REJECTED" };
}
