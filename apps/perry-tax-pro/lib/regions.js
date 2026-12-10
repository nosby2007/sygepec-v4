// Countries a business can operate from: currency, regions, postal code, phone and VAT.
// Pure functions, shared by the browser and the server.
//
// A business's country rides in its profile's booking map (profile.booking.country),
// like the time zone: the Firestore rules accept no new top-level profile field. A
// profile without one is a US business, so nothing existing changes.

export const COUNTRIES = {
  US: {
    code: "US", label: "United States", currency: "USD", dial: "1",
    regionLabel: "State", postalLabel: "ZIP code", postalRequired: true, vatPercent: 0,
  },
  AE: {
    code: "AE", label: "United Arab Emirates", currency: "AED", dial: "971",
    regionLabel: "Emirate", postalLabel: "P.O. Box", postalRequired: false, vatPercent: 5,
  },
};

export const COUNTRY_OPTIONS = Object.values(COUNTRIES).map((c) => [c.code, c.label]);

// ISO 3166-2:AE codes. AZ is Abu Dhabi here, never Arizona: always read with the country.
export const EMIRATES = [
  ["AZ", "Abu Dhabi"], ["DU", "Dubai"], ["SH", "Sharjah"], ["AJ", "Ajman"],
  ["UQ", "Umm Al Quwain"], ["RK", "Ras Al Khaimah"], ["FU", "Fujairah"],
];

export const UAE_TIME_ZONES = [["Asia/Dubai", "Gulf (UAE)"]];

export const countryCode = (value) => (COUNTRIES[String(value || "").toUpperCase()] ? String(value).toUpperCase() : "US");

// The country of a profile ({ booking: { country } }), a registration ({ country }) or a code.
export function countryOf(source) {
  if (typeof source === "string") return countryCode(source);
  return countryCode(source?.booking?.country || source?.country);
}

export const countryInfo = (source) => COUNTRIES[countryOf(source)];
export const currencyOf = (source) => countryInfo(source).currency;
export const isUae = (source) => countryOf(source) === "AE";

// "$45.00" for a US business, "AED 45.00" for one in the Emirates. Amounts are always in
// the currency's minor unit (cents, fils), which is what Stripe expects too.
const formats = new Map();
export function formatMoney(minor, currency = "USD", { whole = false } = {}) {
  const code = COUNTRIES[currency] ? COUNTRIES[currency].currency : String(currency || "USD").toUpperCase();
  const key = `${code}|${whole}`;
  if (!formats.has(key)) {
    formats.set(key, new Intl.NumberFormat("en-US", { style: "currency", currency: code, ...(whole ? { maximumFractionDigits: 0 } : {}) }));
  }
  return formats.get(key).format((Number(minor) || 0) / 100);
}

export const regionName = (state, country) => {
  if (countryOf(country) === "AE") return EMIRATES.find(([k]) => k === String(state || "").toUpperCase())?.[1] || "";
  return "";
};

// A UAE number as people type it ("050 123 4567", "+971 50…", "00971 50…", "50 123 4567")
// becomes E.164 (+97150…). Anything else, and every US number, is returned as typed, so the
// existing US handling (lib/twilio.js toE164) stays exactly as it was.
export function normalizePhone(value, country = "US") {
  const text = String(value ?? "").trim().slice(0, 30);
  if (!text || countryOf(country) !== "AE") return text;
  let digits = text.replace(/\D/g, "");
  if (text.startsWith("+") || digits.startsWith("00")) {
    digits = digits.replace(/^00/, "");
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : text;
  }
  if (digits.startsWith("971") && (digits.length === 11 || digits.length === 12)) return `+${digits}`;
  if (digits.startsWith("0") && (digits.length === 9 || digits.length === 10)) return `+971${digits.slice(1)}`;
  if (digits.length === 9 && digits.startsWith("5")) return `+971${digits}`;
  return text;
}

// The check the forms use: a US number has 10 digits; a UAE one must become E.164.
export function phoneValid(value, country = "US") {
  if (countryOf(country) === "AE") return /^\+\d{8,15}$/.test(normalizePhone(value, "AE"));
  return String(value || "").replace(/\D/g, "").length >= 10;
}

export const phoneHint = (country) =>
  countryOf(country) === "AE" ? "Enter a UAE number like 050 123 4567, or leave it empty." : "Enter a 10-digit phone number, or leave it empty.";

// UAE VAT (5 %). Prices shown to customers include it, so the VAT is the part of a
// VAT-inclusive total: total × 5 / 105, rounded to the fil.
export function vatOf(profile) {
  const info = countryInfo(profile);
  const registered = info.vatPercent > 0 && profile?.booking?.vatRegistered === true;
  return { registered, percent: registered ? info.vatPercent : 0, trn: registered ? String(profile?.booking?.vatTrn || "") : "" };
}

export function includedVat(totalMinor, percent) {
  const p = Number(percent) || 0;
  if (!p || !(totalMinor > 0)) return 0;
  return Math.round((totalMinor * p) / (100 + p));
}

// UAE Tax Registration Number: 15 digits.
export const trnValid = (value) => /^\d{15}$/.test(String(value || "").replace(/\s/g, ""));
