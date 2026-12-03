import { test } from "node:test";
import assert from "node:assert/strict";
import { preparerSheet } from "./preparer-sheet.js";

const intake = {
  personal: { firstName: "Jane", middleInitial: "Q", lastName: "Synthetic", dob: "1980-05-02", ssnLast4: "1234", city: "Perry", state: "GA", zip: "31069" },
  maritalStatus: "MARRIED", filingStatus: "MFJ",
  spouse: { name: "John Synthetic", ssnLast4: "5678", dob: "1979-01-01" },
  dependents: [{ name: "Kid Synthetic", relationship: "Daughter", age: "9", months: "12", ssnLast4: "9012" }],
  topics: { income: ["W2", "SELF_EMPLOYED"], expenses: ["HOME"] },
  forms: [
    { type: "1099NEC", owner: "spouse", issuer: "Gig Co", compensation: "4000", expenses: "500" },
    { type: "W2", owner: "taxpayer", issuer: "Acme", issuerIdLast4: "4321", state: "GA", wages: "52000", fedWithheld: "4100", retirementPlan: true },
    { type: "1098", issuer: "Bank", interest: "6100", propertyTax: "1800" },
  ],
  deductions: { childcare: "3000", estimatedPayments: "800", charity: "" },
  deductionChoice: "itemized",
  other: { digitalAssets: "no" },
  refund: { method: "direct_deposit", accountLast4: "7777" },
  submitted: true,
};

test("sections follow Form 1040 order and income forms are in line order", () => {
  const s = preparerSheet(intake, { taxYear: 2026 });
  assert.deepEqual(s.sections.map((x) => x.key), ["taxpayer", "spouse", "dependents", "income", "adjustments", "deductions", "credits", "payments", "other", "refund"]);
  const income = s.sections.find((x) => x.key === "income");
  assert.match(income.items[0].heading, /^W-2/);
  assert.match(income.items[1].heading, /^1099-NEC .* Spouse$/);
  assert.match(income.note, /A job with a W-2/);
});

test("amounts are formatted, only last 4 digits shown, empty answers skipped", () => {
  const s = preparerSheet(intake, { taxYear: 2026 });
  const tp = s.sections[0].rows;
  assert.ok(tp.some((r) => r.label === "SSN" && r.value === "•••-••-1234"));
  assert.ok(tp.some((r) => r.label === "Age on Dec 31" && r.value === "46"));
  const w2 = s.sections.find((x) => x.key === "income").items[0].rows;
  assert.ok(w2.some((r) => r.value === "$52,000.00"));
  assert.ok(w2.some((r) => /box 13/.test(r.label) && r.value === "Yes"));
  const deductions = s.sections.find((x) => x.key === "deductions");
  assert.ok(!deductions.rows.some((r) => /charity/i.test(r.label)), "empty charity is skipped");
  assert.equal(deductions.items[0].rows.find((r) => /Mortgage interest/.test(r.label)).value, "$6,100.00");
  const refund = s.sections.find((x) => x.key === "refund");
  assert.ok(refund.rows.some((r) => r.value === "••7777"));
  assert.ok(!/\d{6,}/.test(JSON.stringify(s.sections.map((x) => x.rows))), "no full SSN or bank number on the sheet");
});

test("documents are listed with their checklist label", () => {
  const s = preparerSheet(intake, { documents: [{ type: "W2", filename: "w2.pdf", created_at: "2026-02-01" }] });
  assert.deepEqual(s.documents, [{ type: "W-2 Wage Statement", name: "w2.pdf", uploadedAt: "2026-02-01" }]);
});

test("an empty or older questionnaire still renders", () => {
  const empty = preparerSheet({});
  assert.equal(empty.sections.find((x) => x.key === "dependents").items.length, 0);
  assert.equal(empty.sections.some((x) => x.key === "spouse"), false);
  const legacy = preparerSheet({ income: { w2Wages: "30000", w2Withheld: "2000" } });
  assert.match(legacy.sections.find((x) => x.key === "income").empty, /totals only: W-2 wages \$30,000\.00/);
});
