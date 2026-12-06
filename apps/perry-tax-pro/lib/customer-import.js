// Customer import for businesses: reads a spreadsheet the owner already has (CSV, Excel
// .xlsx, or phone contacts .vcf) in the browser, guesses which column is which, and turns
// the rows into customers. Shared by the browser (preview) and the server (checks again).
// Nothing here talks to the network.

export const IMPORT_MAX_ROWS = 2000;
export const IMPORT_FIELDS = [
  { key: "name", label: "Full name" },
  { key: "firstName", label: "First name" },
  { key: "lastName", label: "Last name" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "notes", label: "Notes" },
  { key: "tags", label: "Tags" },
];

// ---- CSV ------------------------------------------------------------------------------

// The separator used by the file: comma, semicolon (French/European Excel) or tab.
function delimiterOf(text) {
  const firstLine = text.slice(0, 2000).split(/\r?\n/)[0] || "";
  const count = (ch) => firstLine.split(ch).length - 1;
  return [",", ";", "\t"].reduce((best, ch) => (count(ch) > count(best) ? ch : best), ",");
}

// RFC 4180 CSV with quoted fields ("a, b", "say ""hi"""), any line ending, and a BOM.
export function parseCsv(input) {
  const text = String(input || "").replace(/^﻿/, "");
  const sep = delimiterOf(text);
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === sep) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.map((r) => r.map((v) => v.trim())).filter((r) => r.some(Boolean));
}

// ---- Phone contacts (vCard) -------------------------------------------------------------

const unescapeVcf = (v) => v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();

// Contacts exported from an iPhone, Android or Google Contacts: one row per contact.
export function parseVcf(input) {
  const text = String(input || "").replace(/\r?\n[ \t]/g, ""); // folded lines
  const rows = [["Name", "Phone", "Email", "Notes"]];
  for (const card of text.split(/BEGIN:VCARD/i).slice(1)) {
    const lines = card.split(/\r?\n/);
    const value = (prop) => {
      const line = lines.find((l) => new RegExp(`^(item\\d+\\.)?${prop}[;:]`, "i").test(l));
      return line ? unescapeVcf(line.slice(line.indexOf(":") + 1)) : "";
    };
    let name = value("FN");
    if (!name) {
      const [last = "", first = ""] = value("N").split(";");
      name = `${first} ${last}`.trim();
    }
    const phone = value("TEL");
    const email = value("EMAIL");
    if (name || phone || email) rows.push([name || phone || email, phone, email, value("NOTE")]);
  }
  return rows;
}

// ---- Columns ---------------------------------------------------------------------------

const norm = (h) => String(h || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// Header words used by Excel lists, Google Contacts, Square, Vagaro, Booksy, Fresha and
// French lists ("Nom", "Prénom", "Téléphone", "Courriel").
const GUESSES = {
  firstName: /^(first( name)?|given( name)?|prenom|first name s)$/,
  lastName: /^(last( name)?|family( name)?|surname|nom de famille)$/,
  name: /^(name|full name|client( name)?|customer( name)?|contact( name)?|display name|nom|nom complet|client)$/,
  phone: /(phone|mobile|cell|tel|telephone|portable|numero)/,
  email: /(e ?mail|courriel)/,
  notes: /^(notes?|comments?|remarques?|memo)$/,
  tags: /^(tags?|labels?|groups?|group membership|categories?)$/,
};

// { field: columnIndex } for the columns we recognise; -1 when not found.
export function guessColumns(header) {
  const cols = header.map(norm);
  const out = {};
  for (const { key } of IMPORT_FIELDS) {
    const re = GUESSES[key];
    // The first column that matches and isn't already taken ("Phone 1 - Value" over "Phone 1 - Type").
    const scored = cols.map((c, i) => ({ i, ok: re.test(c) && !/\btype\b|\blabel\b/.test(c) && !Object.values(out).includes(i) }));
    out[key] = scored.find((s) => s.ok)?.i ?? -1;
  }
  // "Nom" next to "Prénom" is a last name, not a full name.
  if (out.firstName >= 0 && out.name >= 0 && out.lastName < 0 && cols[out.name] === "nom") { out.lastName = out.name; out.name = -1; }
  return out;
}

// True when the first row looks like column titles rather than a customer.
export function hasHeader(rows) {
  const first = rows[0] || [];
  const guess = guessColumns(first);
  const looksLikeData = first.some((v) => String(v).includes("@") || String(v).replace(/\D/g, "").length >= 7);
  return Object.values(guess).some((i) => i >= 0) && !looksLikeData;
}

// A file without column titles: the column with "@" is the email, the one with mostly
// digits the phone, and the first other text column the name.
export function guessFromData(rows) {
  const sample = rows.slice(0, 20);
  const width = Math.max(0, ...sample.map((r) => r.length));
  const share = (i, test) => sample.filter((r) => r[i] && test(String(r[i]))).length / Math.max(1, sample.filter((r) => r[i]).length);
  const out = Object.fromEntries(IMPORT_FIELDS.map((f) => [f.key, -1]));
  for (let i = 0; i < width; i++) {
    if (out.email < 0 && share(i, (v) => v.includes("@")) > 0.5) out.email = i;
    else if (out.phone < 0 && share(i, (v) => v.replace(/\D/g, "").length >= 7 && !/[a-z]/i.test(v)) > 0.5) out.phone = i;
    else if (out.name < 0 && share(i, (v) => /[a-z]/i.test(v)) > 0.5) out.name = i;
  }
  return out;
}

// Rows of a file to { header, data, columns }: titles when the file has them, otherwise
// "Column A", "Column B"… and a guess from the values.
export function readTable(rows) {
  const titled = hasHeader(rows);
  const data = (titled ? rows.slice(1) : rows).slice(0, IMPORT_MAX_ROWS);
  const width = Math.max(0, ...rows.slice(0, 50).map((r) => r.length));
  const header = titled ? rows[0] : Array.from({ length: width }, (_, i) => `Column ${String.fromCharCode(65 + (i % 26))}`);
  return { header, data, columns: titled ? guessColumns(header) : guessFromData(data), truncated: (titled ? rows.length - 1 : rows.length) > IMPORT_MAX_ROWS };
}

const cell = (row, i) => (i >= 0 && row[i] != null ? String(row[i]).trim() : "");

// Spreadsheet rows to { name, phone, email, notes, tags }. Rows without a name, phone or
// email are dropped; a row with only a phone or email uses it as the name.
export function rowsToCustomers(rows, columns) {
  const out = [];
  for (const row of rows) {
    const full = cell(row, columns.name) || `${cell(row, columns.firstName)} ${cell(row, columns.lastName)}`.trim();
    const phone = cell(row, columns.phone);
    const email = cell(row, columns.email).toLowerCase();
    if (!full && !phone && !email) continue;
    out.push({
      name: (full || email || phone).slice(0, 100),
      phone: phone.slice(0, 30),
      email: email.slice(0, 254),
      notes: cell(row, columns.notes).slice(0, 500),
      tags: cell(row, columns.tags).split(/[,;:]/).map((t) => t.replace(/^\*\s*/, "").trim()).filter((t) => t && !/^my contacts$|^\* ?myContacts$/i.test(t)).slice(0, 10),
    });
  }
  return out;
}

// ---- Duplicates ------------------------------------------------------------------------

const digits = (p) => String(p || "").replace(/\D/g, "").slice(-10);
const looksLikeEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

// Same customer when the email or the last 10 digits of the phone match.
export function customerKeys(c) {
  const keys = [];
  const email = String(c.email || "").trim().toLowerCase();
  if (email) keys.push(`e:${email}`);
  if (digits(c.phone).length >= 7) keys.push(`p:${digits(c.phone)}`);
  return keys;
}

// Splits the file's customers into new ones, ones already in the book (or twice in the
// file), and ones with a broken email.
export function planImport(incoming, existing = []) {
  const seen = new Set(existing.flatMap(customerKeys));
  const fresh = [];
  const duplicates = [];
  const invalid = [];
  for (const c of incoming) {
    if (c.email && !looksLikeEmail(c.email)) { invalid.push({ ...c, reason: "Email is not valid" }); continue; }
    const keys = customerKeys(c);
    if (keys.some((k) => seen.has(k))) { duplicates.push(c); continue; }
    keys.forEach((k) => seen.add(k));
    fresh.push(c);
  }
  return { fresh, duplicates, invalid };
}

// A small example file the owner can download and fill in.
export const SAMPLE_CSV = "Name,Phone,Email,Notes,Tags\nJane Doe,(555) 123-4567,jane@example.com,Likes short appointments,braids\nMarc Dupont,555-987-6543,,Prefers Saturdays,\n";
