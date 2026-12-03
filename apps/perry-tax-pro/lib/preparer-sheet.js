// Preparer sheet: the client's questionnaire laid out in Form 1040 order (who, dependents,
// income form by form, adjustments, deductions, credits, payments, refund), so a preparer
// can key the return into professional tax software (TaxAct, Drake...) in one pass without
// hunting through the portal. Pure: the page renders what this returns.
//
// It shows only what the questionnaire stores: last 4 digits of SSNs and bank accounts.
// Full numbers stay in their own protected panels (bank details) and in the documents.

import { FORM_TYPES, MARITAL, TOPICS, formAmounts, ageAtYearEnd, MONEY_DEDUCTIONS } from "./intake-schema.js";
import { FILING_STATUSES, DOC_TYPES } from "./constants.js";

const has = (v) => v !== undefined && v !== null && String(v).trim() !== "";
const usd = (v) => {
  const n = Number(v);
  return has(v) && Number.isFinite(n) ? n.toLocaleString("en-US", { style: "currency", currency: "USD" }) : "";
};
const yn = (v) => (v === "yes" ? "Yes" : v === "no" ? "No" : "");
const check = (v) => (v ? "Yes" : "");
const masked = (last4) => (has(last4) ? `•••-••-${last4}` : "");
const rows = (pairs) => pairs.filter(([, v]) => has(v)).map(([label, value]) => ({ label, value: String(value) }));

// Income forms first in 1040 line order, then the forms used by adjustments and credits.
const INCOME_ORDER = ["W2", "1099INT", "1099DIV", "1099B", "1099G", "1099R", "SSA1099", "1099NEC", "1099K", "1099MISC", "RENTAL", "K1", "OTHER"];
const DEDUCTION_FORMS = ["1098", "1098E", "1098T", "1095A"];

function formBlock(f, taxYear) {
  const def = FORM_TYPES[f.type];
  const owner = f.owner === "spouse" ? "Spouse" : "Taxpayer";
  const lines = [
    [def.issuerLabel, f.issuer],
    ["Payer ID (last 4)", has(f.issuerIdLast4) ? `••${f.issuerIdLast4}` : ""],
    ["State", f.state],
    ...(def.text || []).map(([k, label]) => [label, f[k]]),
    ...formAmounts(def).map(([k, label]) => [label, usd(f[k])]),
    ...(def.flags || []).map(([k, label]) => [label, check(f[k])]),
  ];
  return { heading: `${def.label} · ${def.title} · ${owner}`, rows: rows(lines), documentLinked: has(f.documentId), taxYear };
}

export function preparerSheet(intake = {}, { taxYear = 2026, documents = [] } = {}) {
  const i = intake || {};
  const p = i.personal || {};
  const s = i.spouse || {};
  const r = i.residence || {};
  const o = i.other || {};
  const forms = Array.isArray(i.forms) ? i.forms : [];
  const married = ["MFJ", "MFS", "QSS"].includes(i.filingStatus) || i.maritalStatus === "MARRIED";
  const topicLabel = (key) => Object.values(TOPICS).flat().find((t) => t.key === key)?.label || key;
  const picked = Object.values(i.topics || {}).flat();

  const sections = [];
  sections.push({
    key: "taxpayer", title: "Taxpayer and filing status",
    rows: rows([
      ["Name", [p.firstName, p.middleInitial, p.lastName].filter(has).join(" ")],
      ["SSN", masked(p.ssnLast4)],
      ["Date of birth", p.dob],
      ["Age on Dec 31", ageAtYearEnd(p.dob, taxYear) ?? ""],
      ["Occupation", p.occupation],
      ["Phone", p.phone],
      ["Address", [p.address, p.apt].filter(has).join(", ")],
      ["City, state, ZIP", [p.city, p.state, p.zip].filter(has).join(" ")],
      ["Marital status", MARITAL.find((m) => m.key === i.maritalStatus)?.label],
      ["Filing status", FILING_STATUSES.find((f) => f.key === i.filingStatus)?.label],
      ["Can be claimed by someone else", yn(i.canBeClaimed)],
      ["Blind", check(p.blind)],
      ["Nonresident alien", check(p.nonresidentAlien)],
    ]),
  });
  if (married || has(s.name)) {
    sections.push({
      key: "spouse", title: "Spouse",
      rows: rows([
        ["Name", s.name], ["SSN", masked(s.ssnLast4)], ["Date of birth", s.dob], ["Age on Dec 31", ageAtYearEnd(s.dob, taxYear) ?? ""],
        ["Occupation", s.occupation], ["Blind", check(s.blind)], ["Lived apart last 6 months", yn(s.livedApart)],
      ]),
    });
  }
  sections.push({
    key: "dependents", title: "Dependents",
    items: (i.dependents || []).map((d) => ({
      heading: d.name || "Dependent",
      rows: rows([
        ["Relationship", d.relationship], ["Age", d.age], ["Months lived with taxpayer", d.months], ["SSN", masked(d.ssnLast4)],
        ["Full-time student", check(d.student)], ["Disabled", check(d.disabled)],
      ]),
    })),
    empty: "No dependents entered.",
  });
  const residenceRows = rows([
    ["Moved during the year", check(r.moved)], ["Prior state", r.priorState], ["Move date", r.moveDate],
    ["Not a resident on Dec 31", check(r.notResidentDec31)], ["Other states with income", (r.otherStates || []).join(", ")],
    ["Lived abroad", check(r.abroad)], ["Foreign address", check(r.foreignAddress)], ["Country", r.country],
  ]);
  if (residenceRows.length) sections.push({ key: "residence", title: "Residency (state returns)", rows: residenceRows });

  const byOrder = (order) => order.flatMap((type) => forms.filter((f) => f.type === type));
  const incomeForms = byOrder(INCOME_ORDER);
  sections.push({
    key: "income", title: "Income (one block per form)",
    items: incomeForms.map((f) => formBlock(f, taxYear)),
    empty: forms.length ? "No income forms entered." : legacyIncomeNote(i),
    note: picked.length ? `Topics checked by the client: ${picked.map(topicLabel).join(", ")}.` : "",
  });

  const ded = i.deductions || {};
  const amount = (k) => usd(ded[k]);
  const label = (k) => MONEY_DEDUCTIONS.find(([key]) => key === k)?.[1] || k;
  sections.push({
    key: "adjustments", title: "Adjustments to income",
    rows: rows(["studentLoan", "hsa", "ira", "educator"].map((k) => [label(k), amount(k)])),
    items: byOrder(["1098E"]).map((f) => formBlock(f, taxYear)),
    empty: "None entered.",
  });
  sections.push({
    key: "deductions", title: "Deductions",
    rows: rows([
      ["Client's choice", i.deductionChoice === "itemized" ? "Itemize" : i.deductionChoice === "standard" ? "Standard deduction" : ""],
      ...["medical", "propertyTax", "mortgageInterest", "charity", "carLoanInterest"].map((k) => [label(k), amount(k)]),
    ]),
    items: byOrder(["1098"]).map((f) => formBlock(f, taxYear)),
    empty: "None entered.",
  });
  sections.push({
    key: "credits", title: "Credits",
    rows: rows([[label("childcare"), amount("childcare")]]),
    items: byOrder(["1098T", "1095A"]).map((f) => formBlock(f, taxYear)),
    empty: "None entered.",
  });
  sections.push({
    key: "payments", title: "Payments",
    rows: rows([[label("estimatedPayments"), amount("estimatedPayments")], [label("stateEstimatedPayments"), amount("stateEstimatedPayments")]]),
    note: "Withholding is on each form above (federal and state boxes).",
    empty: "No estimated payments entered.",
  });
  sections.push({
    key: "other", title: "Other questions",
    rows: rows([
      ["Digital assets", yn(o.digitalAssets)], ["Marketplace health insurance (1095-A)", yn(o.marketplace)], ["Has an IRS IP PIN", yn(o.ipPin)],
      ["Presidential fund (taxpayer)", yn(o.presidentialFund)], ["Presidential fund (spouse)", yn(o.spousePresidentialFund)],
    ]),
    empty: "Not answered.",
  });
  const refund = i.refund || {};
  sections.push({
    key: "refund", title: "Refund",
    rows: rows([
      ["Method", { direct_deposit: "Direct deposit", check: "Paper check", apply: "Apply to next year" }[refund.method] || ""],
      ["Account (last 4)", has(refund.accountLast4) ? `••${refund.accountLast4}` : ""],
    ]),
    note: refund.method === "direct_deposit" ? "Full routing and account numbers: open Bank details on the return (protected)." : "",
  });

  const docs = (documents || []).map((d) => ({ type: DOC_TYPES[d.type] || d.type || "Document", name: d.filename || "", uploadedAt: d.created_at || "" }));
  const unknownForms = forms.filter((f) => ![...INCOME_ORDER, ...DEDUCTION_FORMS].includes(f.type)).length;
  return {
    sections,
    documents: docs,
    counts: { forms: forms.length, documents: docs.length, unknownForms },
    submitted: i.submitted === true,
  };
}

function legacyIncomeNote(i) {
  const inc = i.income || {};
  const parts = [["W-2 wages", inc.w2Wages], ["Federal withheld", inc.w2Withheld], ["Self-employment", inc.selfEmployment], ["Interest", inc.interest],
    ["Dividends", inc.dividends], ["Unemployment", inc.unemployment], ["Retirement", inc.retirement], ["Other", inc.other]]
    .filter(([, v]) => has(v) && Number(v) > 0).map(([l, v]) => `${l} ${usd(v)}`);
  return parts.length ? `Older questionnaire, totals only: ${parts.join(" · ")}. Key each form from the documents.` : "No income entered.";
}
