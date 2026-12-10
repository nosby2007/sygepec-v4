import { test } from "node:test";
import assert from "node:assert/strict";
import {
  countryOf, currencyOf, formatMoney, includedVat, normalizePhone, phoneValid, regionName, trnValid, vatOf,
} from "@/lib/regions";
import { parseBusinessRegistration, stepErrors } from "@/lib/business-registration";
import { addressLine, money } from "@/lib/business-display";
import { fullAddress } from "@/lib/business-notify-shared";

const uaeProfile = { name: "Glow Abu Dhabi", address: "Al Wahda Mall", city: "Abu Dhabi", state: "AZ", zip: "", booking: { country: "AE", timeZone: "Asia/Dubai" } };

test("a profile without a country stays a US business in dollars", () => {
  assert.equal(countryOf({}), "US");
  assert.equal(countryOf({ booking: { country: "XX" } }), "US");
  assert.equal(currencyOf(null), "USD");
  assert.equal(money(4500), "$45.00");
  assert.equal(currencyOf(uaeProfile), "AED");
});

test("dirham amounts are shown with their code", () => {
  assert.equal(formatMoney(30000, "AED").replace(/\s/g, " "), "AED 300.00");
  assert.equal(money(4550, "AED").replace(/\s/g, " "), "AED 45.50");
  assert.equal(formatMoney(30000, "AED", { whole: true }).replace(/\s/g, " "), "AED 300");
});

test("UAE numbers become E.164, US numbers are left as typed", () => {
  for (const typed of ["050 123 4567", "+971 50 123 4567", "00971501234567", "971501234567", "50 123 4567"]) {
    assert.equal(normalizePhone(typed, "AE"), "+971501234567", typed);
  }
  assert.equal(normalizePhone("02 123 4567", "AE"), "+97121234567", "landline");
  assert.equal(normalizePhone("(478) 555-0100", "US"), "(478) 555-0100");
  assert.equal(normalizePhone("(478) 555-0100", "AE"), "(478) 555-0100", "not a UAE number: unchanged");
  assert.ok(phoneValid("050 123 4567", "AE"));
  assert.ok(!phoneValid("12345", "AE"));
  assert.ok(phoneValid("478-555-0100", "US"));
});

test("Abu Dhabi is never read as Arizona", () => {
  assert.equal(regionName("AZ", "AE"), "Abu Dhabi");
  assert.equal(addressLine(uaeProfile), "Al Wahda Mall, Abu Dhabi, United Arab Emirates");
  assert.equal(fullAddress({ ...uaeProfile, city: "Mussafah" }), "Al Wahda Mall, Mussafah, Abu Dhabi, UAE");
  assert.equal(addressLine({ address: "1 Main St", city: "Phoenix", state: "AZ", zip: "85001" }), "1 Main St, Phoenix, AZ 85001");
});

test("UAE VAT is the included part of the price, only when registered", () => {
  assert.equal(includedVat(10500, 5), 500);
  assert.equal(includedVat(10000, 0), 0);
  assert.deepEqual(vatOf(uaeProfile), { registered: false, percent: 0, trn: "" });
  const registered = { booking: { country: "AE", vatRegistered: true, vatTrn: "100123456700003" } };
  assert.deepEqual(vatOf(registered), { registered: true, percent: 5, trn: "100123456700003" });
  assert.equal(vatOf({ booking: { country: "US", vatRegistered: true } }).registered, false, "no VAT in the US");
  assert.ok(trnValid("100 123 456 700 003"));
  assert.ok(!trnValid("12345"));
});

test("a UAE salon registers with an emirate, no ZIP and the Gulf time zone", () => {
  const form = {
    country: "AE", ownerName: "Mariam Al Hammadi", email: "owner@example.test", ownerPhone: "050 123 4567",
    displayName: "Glow Abu Dhabi", legalName: "Glow Beauty Salon LLC", entityType: "MULTI_MEMBER_LLC", industry: "BEAUTY", teamSize: "2-5", ein: "",
    serviceMode: "LOCATION", street: "Al Wahda Mall", city: "Abu Dhabi", state: "AZ", zip: "", timeZone: "Asia/Dubai",
    slug: "glow-abu-dhabi", publicPhone: "02 123 4567", terms: true,
  };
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
