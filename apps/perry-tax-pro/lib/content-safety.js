// Report and block for what clients see in the app (business pages and reviews), as
// App Store guideline 1.2 asks for user-generated content. Shared by the server and the
// browser: no server-only imports here.
//
// Blocking is kept on the device in two cookies (works signed in or not):
//   ib_blocked        business ids the person no longer wants to see
//   ib_hidden_reviews review ids hidden for this person
// Reports go to our team as a support ticket (lib/content-reports.js).

export const BLOCK_COOKIE = "ib_blocked";
export const HIDE_COOKIE = "ib_hidden_reviews";
const MAX_IDS = 100;
const ID = /^[A-Za-z0-9_-]{6,64}$/;

export const REPORT_REASONS = [
  ["offensive", "Offensive or hateful"],
  ["harassment", "Harassment or bullying"],
  ["sexual", "Sexual or inappropriate"],
  ["fake", "Fake, scam or misleading"],
  ["spam", "Spam"],
  ["other", "Something else"],
];
const REASON_KEYS = REPORT_REASONS.map(([k]) => k);
export const reasonLabel = (key) => REPORT_REASONS.find(([k]) => k === key)?.[1] || "Something else";

export function parseIdList(value) {
  return [...new Set(String(value || "").split(".").filter((id) => ID.test(id)))].slice(-MAX_IDS);
}

export function toggleId(value, id, on) {
  const list = parseIdList(value).filter((x) => x !== id);
  if (on && ID.test(id)) list.push(id);
  return list.slice(-MAX_IDS).join(".");
}

// What a report must hold. Throws a readable message.
export function cleanReport(input) {
  const businessId = String(input?.businessId || "");
  if (!ID.test(businessId)) throw new Error("This business could not be found.");
  const reviewId = input?.reviewId ? String(input.reviewId) : null;
  if (reviewId && !ID.test(reviewId)) throw new Error("This review could not be found.");
  const reason = REASON_KEYS.includes(input?.reason) ? input.reason : null;
  if (!reason) throw new Error("Choose a reason.");
  const details = String(input?.details || "").replace(/\s+/g, " ").trim().slice(0, 1000);
  return { businessId, reviewId, reason, details };
}
