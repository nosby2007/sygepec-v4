import { test } from "node:test";
import assert from "node:assert/strict";
import {
  COUNTRIES, COUNTRY_OPTIONS, countryOf, currencyOf, defaultZone, formatMoney, fromStripeAmount, includedVat, normalizePhone, phoneValid,
  countryFromLanguages, placeCode, placeLine, postalProblem, regionName, stripeAmount, stripeAvailable, taxIdValid, vatOf,
} from "@/lib/regions";
import { parseBusinessRegistration, stepErrors } from "@/lib/business-registration";
import { addressLine, money } from "@/lib/business-display";
import { fullAddress } from "@/lib/business-notify-shared";
import { exploreCountry } from "@/lib/client-app";

const uaeProfile = { name: "Glow Abu Dhabi", address: "Al Wahda Mall", city: "Abu Dhabi", state: "AZ", zip: "", booking: { country: "AE", timeZone: "Asia/Dubai" } };

test("a profile without a country stays a US business in dollars", () => {
  assert.equal(countryOf({}), "US");
  assert.equal(countryOf({ booking: { country: "XX" } }), "US");
  assert.equal(currencyOf(null), "USD");
  assert.equal(money(4500), "$45.00");
  assert.equal(currencyOf(uaeProfile), "AED");
  assert.equal(COUNTRY_OPTIONS[0][0], "US");
});

test("every country is complete and consistent", () => {
  for (const c of Object.values(COUNTRIES)) {
    assert.match(c.currency, /^[A-Z]{3}$/, c.code);
    assert.match(c.dial, /^\d{1,3}$/, c.code);
    assert.ok(c.zones.length > 0 && c.zones.every(([z]) => z.includes("/")), c.code);
    assert.ok(c.zones.some(([z]) => z === c.defaultZone), `${c.code} default zone is in its list`);
    assert.ok(!c.vatPercent || c.vatIdLabel, `${c.code} names its VAT number`);
    assert.ok(formatMoney(100, c.currency).length > 0);
  }
  for (const code of ["CA", "FR", "BF", "AE", "CI", "SN", "CM", "BE", "CH", "GB", "MA"]) assert.ok(COUNTRIES[code], code);
});

test("amounts are shown in each business's currency", () => {
  assert.equal(formatMoney(30000, "AED").replace(/\s/g, " "), "AED 300.00");
  assert.equal(money(4550, "AED").replace(/\s/g, " "), "AED 45.50");
  assert.equal(formatMoney(30000, "AED", { whole: true }).replace(/\s/g, " "), "AED 300");
  assert.equal(formatMoney(4550, "EUR"), "€45.50");
  assert.equal(formatMoney(4550, "CAD"), "CA$45.50");
  // CFA franc has no decimals: 5,000 F is stored as 500000 like any other amount.
  assert.equal(formatMoney(500000, "XOF").replace(/\s/g, " "), "F CFA 5,000");
});

test("zero-decimal currencies are converted only at the Stripe boundary", () => {
  assert.equal(stripeAmount(500000, "XOF"), 5000);
  assert.equal(fromStripeAmount(5000, "xof"), 500000);
  assert.equal(stripeAmount(4550, "EUR"), 4550);
  assert.equal(stripeAmount(1000, "JPY"), 10);
});

test("Stripe payouts only where Stripe serves the country", () => {
  for (const code of ["US", "CA", "FR", "AE", "GB", "BE", "CH"]) assert.ok(stripeAvailable(code), code);
  for (const code of ["BF", "CI", "SN", "CM", "MA"]) assert.ok(!stripeAvailable(code), code);
});

test("local numbers become E.164 for the business's country; US numbers are left as typed", () => {
  for (const typed of ["050 123 4567", "+971 50 123 4567", "00971501234567", "971501234567", "50 123 4567"]) {
    assert.equal(normalizePhone(typed, "AE"), "+971501234567", typed);
  }
  assert.equal(normalizePhone("02 123 4567", "AE"), "+97121234567", "landline");
  assert.equal(normalizePhone("06 12 34 56 78", "FR"), "+33612345678");
  assert.equal(normalizePhone("70 12 34 56", "BF"), "+22670123456");
  assert.equal(normalizePhone("07 07 12 34 56", "CI"), "+2250707123456", "Ivory Coast keeps the leading 0");
  assert.equal(normalizePhone("(514) 555-0100", "CA"), "+15145550100");
  assert.equal(normalizePhone("(478) 555-0100", "US"), "(478) 555-0100");
  assert.equal(normalizePhone("(478) 555-0100", "AE"), "(478) 555-0100", "not a UAE number: unchanged");
  assert.ok(phoneValid("050 123 4567", "AE"));
  assert.ok(phoneValid("06 12 34 56 78", "FR"));
  assert.ok(!phoneValid("12345", "AE"));
  assert.ok(phoneValid("478-555-0100", "US"));
});

test("regions are read with their country: Abu Dhabi is never Arizona", () => {
  assert.equal(regionName("AZ", "AE"), "Abu Dhabi");
  assert.equal(regionName("QC", "CA"), "Quebec");
  assert.equal(regionName("AZ", "FR"), "", "France names no region");
  assert.equal(addressLine(uaeProfile), "Al Wahda Mall, Abu Dhabi, United Arab Emirates");
  assert.equal(fullAddress({ ...uaeProfile, city: "Mussafah" }), "Al Wahda Mall, Mussafah, Abu Dhabi, United Arab Emirates");
  assert.equal(addressLine({ address: "12 rue Oberkampf", city: "Paris", zip: "75011", booking: { country: "FR" } }), "12 rue Oberkampf, Paris 75011, France");
  assert.equal(addressLine({ address: "Avenue Kwame Nkrumah", city: "Ouagadougou", booking: { country: "BF" } }), "Avenue Kwame Nkrumah, Ouagadougou, Burkina Faso");
  assert.equal(addressLine({ address: "1 Main St", city: "Phoenix", state: "AZ", zip: "85001" }), "1 Main St, Phoenix, AZ 85001");
});

test("postal codes and time zones follow the country", () => {
  assert.equal(postalProblem("", "US"), "Enter a 5-digit ZIP code.");
  assert.equal(postalProblem("", "FR"), "");
  assert.equal(postalProblem("H2X 1Y4", "CA"), "");
  assert.ok(postalProblem("12345", "CA"));
  assert.equal(defaultZone("CA", "BC"), "America/Vancouver");
  assert.equal(defaultZone("BF"), "Africa/Ouagadougou");
  assert.equal(defaultZone("US", "AZ"), "America/Phoenix");
});

test("VAT is the included part of the price, only when registered and where prices include it", () => {
  assert.equal(includedVat(10500, 5), 500);
  assert.equal(includedVat(12000, 20), 2000);
  assert.equal(includedVat(10000, 0), 0);
  assert.deepEqual(vatOf(uaeProfile), { registered: false, percent: 0, trn: "", idLabel: "TRN" });
  const registered = { booking: { country: "AE", vatRegistered: true, vatTrn: "100123456700003" } };
  assert.deepEqual(vatOf(registered), { registered: true, percent: 5, trn: "100123456700003", idLabel: "TRN" });
  assert.equal(vatOf({ booking: { country: "FR", vatRegistered: true, vatTrn: "FR12345678901" } }).percent, 20);
  assert.equal(vatOf({ booking: { country: "US", vatRegistered: true } }).registered, false, "no VAT in the US");
  assert.equal(vatOf({ booking: { country: "CA", vatRegistered: true } }).registered, false, "Canada adds sales tax on top");
  assert.ok(taxIdValid("100 123 456 700 003", "AE"));
  assert.ok(!taxIdValid("12345", "AE"));
  assert.ok(taxIdValid("FR 12 345678901", "FR"));
  assert.ok(taxIdValid("00012345A", "BF"));
});

const salon = (over) => ({
  ownerName: "Owner Name", email: "owner@example.test", ownerPhone: "",
  displayName: "Glow Studio", legalName: "Glow Studio SARL", entityType: "MULTI_MEMBER_LLC", industry: "BEAUTY", teamSize: "2-5", ein: "",
  serviceMode: "LOCATION", street: "12 Main Street", city: "City", state: "", zip: "", slug: "glow-studio", publicPhone: "", terms: true, ...over,
});

test("a UAE salon registers with an emirate, no ZIP and the Gulf time zone", () => {
  const form = salon({ country: "AE", ownerPhone: "050 123 4567", city: "Abu Dhabi", state: "AZ", timeZone: "Asia/Dubai", publicPhone: "02 123 4567" });
  const { errors, owner, profile, registration } = parseBusinessRegistration(form);
  assert.deepEqual(errors, {});
  assert.equal(owner.phone, "+971501234567");
  assert.equal(profile.phone, "+97121234567");
  assert.deepEqual(profile.booking, { timeZone: "Asia/Dubai", country: "AE" });
  assert.equal(registration.country, "AE");
  assert.equal(registration.einLast4, null);
  assert.equal(stepErrors("location", { ...form, state: "CA" }).state, "Choose the emirate.");
  assert.equal(stepErrors("location", { ...form, timeZone: "America/New_York" }).timeZone, "Choose the time zone.");
  // The same address checked as a US business still needs a state and a ZIP.
  const us = stepErrors("location", { ...form, country: "US", state: "DU" });
  assert.ok(us.state && us.zip && us.timeZone);
});

test("salons in Canada, France and Burkina Faso register the same way", () => {
  const ca = parseBusinessRegistration(salon({ country: "CA", city: "Montréal", state: "QC", zip: "H2X 1Y4", timeZone: "America/Toronto", ownerPhone: "514 555 0100" }));
  assert.deepEqual(ca.errors, {});
  assert.equal(ca.owner.phone, "+15145550100");
  assert.equal(stepErrors("location", salon({ country: "CA", city: "Montréal", timeZone: "America/Toronto" })).state, "Choose the province.");

  const fr = parseBusinessRegistration(salon({ country: "FR", city: "Paris", state: "XX", zip: "75011", timeZone: "Europe/Paris", ownerPhone: "06 12 34 56 78" }));
  assert.deepEqual(fr.errors, {});
  assert.equal(fr.profile.state, "", "no region in France");
  assert.equal(fr.owner.phone, "+33612345678");

  const bf = parseBusinessRegistration(salon({ country: "BF", city: "Ouagadougou", timeZone: "Africa/Ouagadougou", publicPhone: "70 12 34 56" }));
  assert.deepEqual(bf.errors, {});
  assert.equal(bf.profile.phone, "+22670123456");
  assert.deepEqual(bf.profile.booking, { timeZone: "Africa/Ouagadougou", country: "BF" });
  assert.equal(stepErrors("location", salon({ country: "BF", city: "Ouagadougou", timeZone: "Europe/Paris" })).timeZone, "Choose the time zone.");
});

test("lists show a place without mistaking an emirate for a US state", () => {
  assert.equal(placeCode("AZ", "AE"), "AE");
  assert.equal(placeCode("QC", "CA"), "QC");
  assert.equal(placeCode("ga", undefined), "GA");
  assert.equal(placeLine("Mussafah", "AZ", "AE"), "Mussafah, Abu Dhabi, United Arab Emirates");
  assert.equal(placeLine("Abu Dhabi", "AZ", "AE"), "Abu Dhabi, United Arab Emirates");
  assert.equal(placeLine("Ouagadougou", "", "BF"), "Ouagadougou, Burkina Faso");
  assert.equal(placeLine("Macon", "GA", "US"), "Macon, GA");
  assert.equal(countryFromLanguages("fr-BF,fr;q=0.9,en;q=0.8"), "BF");
  assert.equal(countryFromLanguages("fr,en;q=0.8"), "");
  assert.equal(countryFromLanguages("en-US"), "US");
});

test("Explore shows the visitor's country, or every country when it has none", () => {
  const all = [{ name: "Perry Cuts", country: "US" }, { name: "Glow", country: "AE" }, { name: "Coiffure Ouaga", country: "BF" }, { name: "Old", country: undefined }];
  const bf = exploreCountry(all, { detected: "BF" });
  assert.equal(bf.country, "BF");
  assert.deepEqual(bf.businesses.map((b) => b.name), ["Coiffure Ouaga"]);
  assert.deepEqual(exploreCountry(all, { detected: "US" }).businesses.map((b) => b.name), ["Perry Cuts", "Old"]);
  const fr = exploreCountry(all, { detected: "FR" });
  assert.equal(fr.country, "ALL", "no business in France yet: show everyone");
  assert.equal(fr.businesses.length, 4);
  const chosen = exploreCountry(all, { chosen: "FR", detected: "BF" });
  assert.equal(chosen.country, "FR", "a chosen country stays, even empty");
  assert.equal(chosen.businesses.length, 0);
  assert.ok(chosen.options.some(([c]) => c === "FR"));
  assert.equal(exploreCountry(all, { chosen: "ALL", detected: "BF" }).businesses.length, 4);
  assert.equal(exploreCountry(all, { chosen: "zz" }).country, "ALL");
});