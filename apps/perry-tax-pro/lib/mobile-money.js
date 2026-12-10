import "server-only";
import { summarizeBusiness } from "@/lib/business";
import { ENTITY_TYPES, RETURN_FLOW, dueDate } from "@/lib/business-return";
import { reserveSummary } from "@/lib/connect";
import { getDocument, queryCollection, TAX_TENANT } from "@/lib/firebase";
import { countryOf, currencyOf } from "@/lib/regions";

// The app's Taxes & books screen: this year's books, the estimated-tax set-aside, and the
// business tax returns, with what the owner can do next on each.
export async function loadTaxesAndBooks(session, now = new Date()) {
  const year = now.getUTCFullYear();
  const mine = (collection, extra = []) => queryCollection(collection, session.idToken, {
    filters: [["clientId", "EQUAL", session.uid], ["tenantId", "EQUAL", TAX_TENANT], ...extra], limit: 1000,
  }).catch(() => []);
  const [entries, cases, reserve, profile] = await Promise.all([
    mine("taxBusinessEntries", [["taxYear", "EQUAL", year]]),
    mine("taxBusinessYearEnd"),
    reserveSummary(session.uid, now.getTime()).catch(() => null),
    getDocument(`bizProfiles/${session.uid}`, session.idToken).catch(() => null),
  ]);
  const returns = (await Promise.all(cases.map((c) => getDocument(`taxBusinessReturns/${c.id}`, session.idToken).catch(() => null)))).filter(Boolean);
  // US tax returns only: a UAE business sees its books, in dirhams, and no IRS steps.
  const us = countryOf(profile) === "US";
  const startedYears = new Set([...cases.map((c) => c.taxYear), ...returns.map((r) => r.taxYear)]);
  return {
    year,
    us,
    currency: currencyOf(profile),
    books: { ...summarizeBusiness(entries), count: entries.length },
    reserve,
    returns: returns.sort((a, b) => b.taxYear - a.taxYear).map((r) => {
      const entity = ENTITY_TYPES[r.entityType];
      return {
        id: r.caseId, taxYear: r.taxYear, form: entity?.form || "Form to be confirmed",
        status: RETURN_FLOW[r.status]?.label || "In review", accepted: r.status === "ACCEPTED",
        due: entity ? dueDate(r.entityType, r.taxYear, { extended: r.extended }) : null,
        sign: r.status === "AWAITING_SIGNATURE" ? entity?.signatureForm || "the e-file form" : null,
      };
    }),
    // Sent to a preparer, return not opened yet.
    waiting: cases.filter((c) => !returns.some((r) => r.caseId === c.id)).map((c) => ({ id: c.id, taxYear: c.taxYear, sentAt: c.createdAt })),
    // Last year's return is the one to start; this year's only once the year is over.
    canStart: !us || startedYears.has(year - 1) ? null : year - 1,
  };
}
