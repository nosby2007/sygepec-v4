// Countries a business can operate from: currency, phone, time zones, regions, postal
// code, VAT and whether Stripe can pay it out. Pure data and functions, shared by the
// browser and the server. Adding a country is one line in COUNTRY_ROWS.
//
// A business's country rides in its profile's booking map (profile.booking.country),
// like the time zone: the Firestore rules accept no new top-level profile field. A
// profile without one is a US business, so nothing existing changes.
//
// Amounts are stored the same way in every currency: the price × 100 ("cents"), even
// for currencies without decimals (XOF, XAF, JPY…). Stripe wants those in whole units,
// so stripeAmount() / fromStripeAmount() convert at the Stripe boundary only.

// ---- United States (kept as before) ----------------------------------------------------
export const US_TIME_ZONES = [
  ["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"],
  ["America/Phoenix", "Arizona"], ["America/Los_Angeles", "Pacific"], ["America/Anchorage", "Alaska"],
  ["Pacific/Honolulu", "Hawaii"], ["America/Puerto_Rico", "Atlantic (Puerto Rico)"],
];
export const US_STATES = ["AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "PR", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"];
const US_STATE_ZONE = {
  CT: "America/New_York", DE: "America/New_York", DC: "America/New_York", FL: "America/New_York", GA: "America/New_York", IN: "America/New_York", KY: "America/New_York", ME: "America/New_York", MD: "America/New_York", MA: "America/New_York", MI: "America/New_York", NH: "America/New_York", NJ: "America/New_York", NY: "America/New_York", NC: "America/New_York", OH: "America/New_York", PA: "America/New_York", RI: "America/New_York", SC: "America/New_York", VT: "America/New_York", VA: "America/New_York", WV: "America/New_York",
  AL: "America/Chicago", AR: "America/Chicago", IL: "America/Chicago", IA: "America/Chicago", KS: "America/Chicago", LA: "America/Chicago", MN: "America/Chicago", MS: "America/Chicago", MO: "America/Chicago", NE: "America/Chicago", ND: "America/Chicago", OK: "America/Chicago", SD: "America/Chicago", TN: "America/Chicago", TX: "America/Chicago", WI: "America/Chicago",
  CO: "America/Denver", ID: "America/Denver", MT: "America/Denver", NM: "America/Denver", UT: "America/Denver", WY: "America/Denver",
  AZ: "America/Phoenix", CA: "America/Los_Angeles", NV: "America/Los_Angeles", OR: "America/Los_Angeles", WA: "America/Los_Angeles",
  AK: "America/Anchorage", HI: "Pacific/Honolulu", PR: "America/Puerto_Rico",
};

// ---- Regions where an address names one ------------------------------------------------
const CA_PROVINCES = [
  ["AB", "Alberta", "America/Edmonton"], ["BC", "British Columbia", "America/Vancouver"], ["MB", "Manitoba", "America/Winnipeg"],
  ["NB", "New Brunswick", "America/Halifax"], ["NL", "Newfoundland and Labrador", "America/St_Johns"], ["NS", "Nova Scotia", "America/Halifax"],
  ["NT", "Northwest Territories", "America/Edmonton"], ["NU", "Nunavut", "America/Winnipeg"], ["ON", "Ontario", "America/Toronto"],
  ["PE", "Prince Edward Island", "America/Halifax"], ["QC", "Quebec", "America/Toronto"], ["SK", "Saskatchewan", "America/Regina"],
  ["YT", "Yukon", "America/Vancouver"],
];
// ISO 3166-2:AE codes. AZ is Abu Dhabi here, never Arizona: always read with the country.
export const EMIRATES = [
  ["AZ", "Abu Dhabi"], ["DU", "Dubai"], ["SH", "Sharjah"], ["AJ", "Ajman"],
  ["UQ", "Umm Al Quwain"], ["RK", "Ras Al Khaimah"], ["FU", "Fujairah"],
];

const REGIONS = {
  US: { label: "State", list: US_STATES.map((s) => [s, s]), zone: (r) => US_STATE_ZONE[r] },
  CA: { label: "Province", list: CA_PROVINCES.map(([k, l]) => [k, l]), zone: (r) => CA_PROVINCES.find(([k]) => k === r)?.[2] },
  AE: { label: "Emirate", list: EMIRATES },
};

const ZONES = {
  US: US_TIME_ZONES,
  CA: [["America/Toronto", "Eastern"], ["America/Winnipeg", "Central"], ["America/Regina", "Saskatchewan"], ["America/Edmonton", "Mountain"], ["America/Vancouver", "Pacific"], ["America/Halifax", "Atlantic"], ["America/St_Johns", "Newfoundland"]],
  MX: [["America/Mexico_City", "Central"], ["America/Cancun", "Quintana Roo"], ["America/Chihuahua", "Chihuahua"], ["America/Hermosillo", "Sonora"], ["America/Tijuana", "Baja California"]],
  AU: [["Australia/Sydney", "Eastern (NSW, VIC, ACT, TAS)"], ["Australia/Brisbane", "Queensland"], ["Australia/Adelaide", "Central (SA)"], ["Australia/Darwin", "Northern Territory"], ["Australia/Perth", "Western"]],
  BR: [["America/Sao_Paulo", "Brasília"], ["America/Manaus", "Amazon"], ["America/Fortaleza", "Northeast"], ["America/Rio_Branco", "Acre"]],
  CD: [["Africa/Kinshasa", "Kinshasa (West)"], ["Africa/Lubumbashi", "Lubumbashi (East)"]],
};

// code, name, currency, phone dial code, national trunk "0" dropped in E.164, main zone,
// VAT included in consumer prices (percent, or 0), name of the VAT number, Stripe payouts.
// Stripe: countries where Stripe accounts exist and a US platform can onboard them; a
// country left out still works for bookings, books and cash, without online card payments.
const COUNTRY_ROWS = [
  // North America and the Caribbean
  ["US", "United States", "USD", "1", false, "America/New_York", 0, "", true],
  ["CA", "Canada", "CAD", "1", false, "America/Toronto", 0, "", true],
  ["MX", "Mexico", "MXN", "52", false, "America/Mexico_City", 16, "RFC", true],
  ["HT", "Haiti", "HTG", "509", false, "America/Port-au-Prince", 10, "NIF", false],
  ["BR", "Brazil", "BRL", "55", true, "America/Sao_Paulo", 0, "", false],
  // Europe
  ["FR", "France", "EUR", "33", true, "Europe/Paris", 20, "VAT number (TVA)", true],
  ["BE", "Belgium", "EUR", "32", true, "Europe/Brussels", 21, "VAT number", true],
  ["CH", "Switzerland", "CHF", "41", true, "Europe/Zurich", 8.1, "VAT number (UID)", true],
  ["LU", "Luxembourg", "EUR", "352", false, "Europe/Luxembourg", 17, "VAT number", true],
  ["DE", "Germany", "EUR", "49", true, "Europe/Berlin", 19, "VAT number (USt-IdNr.)", true],
  ["IT", "Italy", "EUR", "39", false, "Europe/Rome", 22, "VAT number (Partita IVA)", true],
  ["ES", "Spain", "EUR", "34", false, "Europe/Madrid", 21, "VAT number (NIF)", true],
  ["PT", "Portugal", "EUR", "351", false, "Europe/Lisbon", 23, "VAT number (NIF)", true],
  ["NL", "Netherlands", "EUR", "31", true, "Europe/Amsterdam", 21, "VAT number", true],
  ["IE", "Ireland", "EUR", "353", true, "Europe/Dublin", 23, "VAT number", true],
  ["GB", "United Kingdom", "GBP", "44", true, "Europe/London", 20, "VAT number", true],
  ["AT", "Austria", "EUR", "43", true, "Europe/Vienna", 20, "VAT number (UID)", true],
  ["SE", "Sweden", "SEK", "46", true, "Europe/Stockholm", 25, "VAT number", true],
  ["NO", "Norway", "NOK", "47", false, "Europe/Oslo", 25, "VAT number (MVA)", true],
  ["DK", "Denmark", "DKK", "45", false, "Europe/Copenhagen", 25, "VAT number (CVR)", true],
  ["FI", "Finland", "EUR", "358", true, "Europe/Helsinki", 25.5, "VAT number", true],
  ["PL", "Poland", "PLN", "48", false, "Europe/Warsaw", 23, "VAT number (NIP)", true],
  ["GR", "Greece", "EUR", "30", false, "Europe/Athens", 24, "VAT number (AFM)", true],
  ["RO", "Romania", "RON", "40", true, "Europe/Bucharest", 19, "VAT number (CUI)", true],
  // West and Central Africa (CFA franc and neighbours)
  ["BF", "Burkina Faso", "XOF", "226", false, "Africa/Ouagadougou", 18, "IFU", false],
  ["CI", "Côte d'Ivoire", "XOF", "225", false, "Africa/Abidjan", 18, "NCC", false],
  ["SN", "Senegal", "XOF", "221", false, "Africa/Dakar", 18, "NINEA", false],
  ["ML", "Mali", "XOF", "223", false, "Africa/Bamako", 18, "NIF", false],
  ["BJ", "Benin", "XOF", "229", false, "Africa/Porto-Novo", 18, "IFU", false],
  ["TG", "Togo", "XOF", "228", false, "Africa/Lome", 18, "NIF", false],
  ["NE", "Niger", "XOF", "227", false, "Africa/Niamey", 19, "NIF", false],
  ["GN", "Guinea", "GNF", "224", false, "Africa/Conakry", 18, "NIF", false],
  ["CM", "Cameroon", "XAF", "237", false, "Africa/Douala", 19.25, "NIU", false],
  ["GA", "Gabon", "XAF", "241", false, "Africa/Libreville", 18, "NIF", false],
  ["CG", "Congo", "XAF", "242", false, "Africa/Brazzaville", 18, "NIU", false],
  ["CD", "DR Congo", "CDF", "243", true, "Africa/Kinshasa", 16, "NIF", false],
  ["RW", "Rwanda", "RWF", "250", true, "Africa/Kigali", 18, "TIN", false],
  ["MG", "Madagascar", "MGA", "261", true, "Indian/Antananarivo", 20, "NIF", false],
  ["NG", "Nigeria", "NGN", "234", true, "Africa/Lagos", 7.5, "TIN", false],
  ["GH", "Ghana", "GHS", "233", true, "Africa/Accra", 15, "TIN", false],
  ["KE", "Kenya", "KES", "254", true, "Africa/Nairobi", 16, "KRA PIN", false],
  ["ZA", "South Africa", "ZAR", "27", true, "Africa/Johannesburg", 15, "VAT number", false],
  // North Africa and the Middle East
  ["MA", "Morocco", "MAD", "212", true, "Africa/Casablanca", 20, "ICE", false],
  ["TN", "Tunisia", "TND", "216", false, "Africa/Tunis", 19, "Matricule fiscal", false],
  ["DZ", "Algeria", "DZD", "213", true, "Africa/Algiers", 19, "NIF", false],
  ["AE", "United Arab Emirates", "AED", "971", true, "Asia/Dubai", 5, "TRN", true],
  ["SA", "Saudi Arabia", "SAR", "966", true, "Asia/Riyadh", 15, "VAT number", false],
  ["QA", "Qatar", "QAR", "974", false, "Asia/Qatar", 0, "", false],
  // Asia-Pacific
  ["AU", "Australia", "AUD", "61", true, "Australia/Sydney", 10, "ABN", true],
  ["NZ", "New Zealand", "NZD", "64", true, "Pacific/Auckland", 15, "GST number", true],
  ["SG", "Singapore", "SGD", "65", false, "Asia/Singapore", 9, "GST number", true],
  ["HK", "Hong Kong", "HKD", "852", false, "Asia/Hong_Kong", 0, "", true],
  ["JP", "Japan", "JPY", "81", true, "Asia/Tokyo", 10, "Registration number", true],
];

const POSTAL = {
  US: { label: "ZIP", required: true, pattern: /^\d{5}(-\d{4})?$/, message: "Enter a 5-digit ZIP code." },
  CA: { label: "Postal code", pattern: /^[A-Za-z]\d[A-Za-z] ?\d[A-Za-z]\d$/, message: "A Canadian postal code looks like A1A 1A1." },
  AE: { label: "P.O. Box" },
  GB: { label: "Postcode" },
};

export const COUNTRIES = Object.fromEntries(COUNTRY_ROWS.map(([code, label, currency, dial, trunk, zone, vat, vatIdLabel, stripe]) => [code, {
  code, label, currency, dial, trunk, stripe,
  zones: ZONES[code] || [[zone, zone.split("/").pop().replace(/_/g, " ")]],
  defaultZone: zone,
  regionLabel: REGIONS[code]?.label || "",
  regions: REGIONS[code]?.list || null,
  postalLabel: POSTAL[code]?.label || "Postal code",
  postalRequired: POSTAL[code]?.required === true,
  vatPercent: vat,
  vatIdLabel,
}]));

// The sign-up list: the United States first, then by name.
export const COUNTRY_OPTIONS = [["US", "United States"], ...COUNTRY_ROWS.filter(([c]) => c !== "US").map(([c, l]) => [c, l]).sort((a, b) => a[1].localeCompare(b[1]))];

export const countryCode = (value) => (COUNTRIES[String(value || "").toUpperCase()] ? String(value).toUpperCase() : "US");

// The country of a profile ({ booking: { country } }), a registration ({ country }) or a code.
export function countryOf(source) {
  if (typeof source === "string") return countryCode(source);
  return countryCode(source?.booking?.country || source?.country);
}

export const countryInfo = (source) => COUNTRIES[countryOf(source)];
export const currencyOf = (source) => countryInfo(source).currency;
export const isUs = (source) => countryOf(source) === "US";
export const stripeAvailable = (source) => countryInfo(source).stripe;
export const regionsOf = (source) => countryInfo(source).regions;
export const timeZonesOf = (source) => countryInfo(source).zones;

// The usual zone for a region (US state, Canadian province), else the country's main zone.
export function defaultZone(country, region = "") {
  const code = countryOf(country);
  return REGIONS[code]?.zone?.(String(region || "").toUpperCase()) || COUNTRIES[code].defaultZone;
}

export function regionName(state, country) {
  const list = regionsOf(country);
  const key = String(state || "").toUpperCase();
  return list?.find(([k]) => k === key)?.[1] || "";
}

// The short place code lists show after a city: the state in the US, the province in Canada
// (QC, ON… collide with no US state), else the country code ("Abu Dhabi, AE", "Paris, FR").
// An emirate code is never shown alone: AZ would read as Arizona.
export function placeCode(state, country) {
  const code = countryOf(country);
  return code === "US" || code === "CA" ? String(state || "").trim().toUpperCase() : code;
}

// A city for people: "Macon, GA", "Montréal, QC", "Mussafah, Abu Dhabi, United Arab Emirates",
// "Ouagadougou, Burkina Faso".
export function placeLine(city, state, country) {
  const code = countryOf(country);
  const town = String(city || "").trim();
  if (code === "US" || code === "CA") return [town, String(state || "").trim().toUpperCase()].filter(Boolean).join(", ");
  const region = regionName(state, code);
  return [town, region && region !== town ? region : "", COUNTRIES[code].label].filter(Boolean).join(", ");
}

// The country of someone browsing, from Accept-Language ("fr-BF,fr;q=0.9" -> BF), or "".
export function countryFromLanguages(header) {
  for (const part of String(header || "").split(",")) {
    const region = part.trim().split(";")[0].split("-")[1];
    if (region && COUNTRIES[region.toUpperCase()]) return region.toUpperCase();
  }
  return "";
}

// Checks a postal code for the country:"" when fine, otherwise the message to show.
export function postalProblem(value, country) {
  const code = countryOf(country);
  const rule = POSTAL[code] || {};
  const text = String(value || "").trim();
  if (!text) return rule.required ? rule.message : "";
  if (text.length > 10) return "The postal code is too long.";
  return rule.pattern && !rule.pattern.test(text) ? rule.message : "";
}

// ---- Money -----------------------------------------------------------------------------
// Stripe's zero-decimal currencies (amounts in whole units).
const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);
export const zeroDecimal = (currency) => ZERO_DECIMAL.has(String(currency || "").toUpperCase());
export const stripeAmount = (cents, currency) => (zeroDecimal(currency) ? Math.round(cents / 100) : cents);
export const fromStripeAmount = (amount, currency) => (zeroDecimal(currency) ? amount * 100 : amount);

// "$45.00" for a US business, "AED 45.00", "€45.00", "XOF 5,000"… for others.
const formats = new Map();
export function formatMoney(cents, currency = "USD", { whole = false } = {}) {
  const code = COUNTRIES[currency] ? COUNTRIES[currency].currency : String(currency || "USD").toUpperCase();
  const key = `${code}|${whole}`;
  if (!formats.has(key)) {
    let format;
    try {
      format = new Intl.NumberFormat("en-US", { style: "currency", currency: code, ...(whole || zeroDecimal(code) ? { maximumFractionDigits: 0, minimumFractionDigits: 0 } : {}) });
    } catch {
      format = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
    }
    formats.set(key, format);
  }
  return formats.get(key).format((Number(cents) || 0) / 100);
}

// ---- Phone -----------------------------------------------------------------------------
// A number typed the local way becomes E.164 for the business's country: "06 12 34 56 78"
// in France -> +33612345678, "70 12 34 56" in Burkina Faso -> +22670123456, "050 123 4567"
// in the Emirates -> +971501234567. "+…" and "00…" are kept as international numbers.
// US numbers are returned as typed, so the existing US handling (lib/twilio.js) is unchanged.
export function normalizePhone(value, country = "US") {
  const text = String(value ?? "").trim().slice(0, 30);
  const c = countryInfo(country);
  if (!text || c.code === "US") return text;
  let digits = text.replace(/\D/g, "");
  if (text.startsWith("+") || digits.startsWith("00")) {
    digits = digits.replace(/^00/, "");
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : text;
  }
  if (c.dial === "1") {
    if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
    return digits.length === 10 ? `+1${digits}` : text;
  }
  // Already with the country code, without the "+": 971501234567, 22670123456.
  if (digits.startsWith(c.dial) && digits.length - c.dial.length >= 8 && digits.length <= 15) return `+${digits}`;
  if (c.trunk && digits.startsWith("0")) digits = digits.slice(1);
  const [min, max] = NATIONAL_LENGTH[c.code] || [6, 15 - c.dial.length];
  return digits.length >= min && digits.length <= max ? `+${c.dial}${digits}` : text;
}

// Length of the national number (after the trunk 0) where it is fixed or well known, so a
// number from elsewhere is not turned into a local one. Other countries: 6 digits or more.
const NATIONAL_LENGTH = {
  AE: [8, 9], FR: [9, 9], BE: [8, 9], CH: [9, 9], LU: [6, 11], GB: [9, 10], DE: [6, 13], ES: [9, 9], IT: [6, 11], PT: [9, 9], NL: [9, 9],
  BF: [8, 8], CI: [10, 10], SN: [9, 9], ML: [8, 8], BJ: [8, 10], TG: [8, 8], NE: [8, 8], GN: [9, 9], CM: [9, 9], GA: [7, 8], CG: [9, 9], CD: [9, 9],
  MA: [9, 9], TN: [8, 8], DZ: [8, 9], HT: [8, 8], SA: [9, 9], QA: [8, 8], AU: [9, 9], SG: [8, 8], HK: [8, 8], MX: [10, 10],
};

// The check the forms use: a US number has 10 digits; elsewhere it must become E.164.
export function phoneValid(value, country = "US") {
  if (countryOf(country) === "US") return String(value || "").replace(/\D/g, "").length >= 10;
  return /^\+\d{8,15}$/.test(normalizePhone(value, country));
}

export const phoneHint = (country) =>
  countryOf(country) === "US" ? "Enter a 10-digit phone number, or leave it empty." : `Enter a phone number in ${countryInfo(country).label} or with its +country code, or leave it empty.`;

// ---- VAT -------------------------------------------------------------------------------
// Where prices shown to customers include VAT (most countries outside North America), a
// VAT-registered business sees the VAT part of each total: total × rate / (100 + rate).
export function vatOf(profile) {
  const info = countryInfo(profile);
  const registered = info.vatPercent > 0 && profile?.booking?.vatRegistered === true;
  return { registered, percent: registered ? info.vatPercent : 0, trn: registered ? String(profile?.booking?.vatTrn || "") : "", idLabel: info.vatIdLabel };
}

export function includedVat(totalCents, percent) {
  const p = Number(percent) || 0;
  if (!p || !(totalCents > 0)) return 0;
  return Math.round((totalCents * p) / (100 + p));
}

// The business's VAT / tax number: UAE TRN = 15 digits; elsewhere 4–20 letters and digits.
export function taxIdValid(value, country) {
  const text = String(value || "").replace(/[\s.-]/g, "");
  if (countryOf(country) === "AE") return /^\d{15}$/.test(text);
  return /^[A-Za-z0-9]{4,20}$/.test(text);
}
