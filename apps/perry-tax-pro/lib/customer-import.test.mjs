import test from "node:test";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import { guessColumns, parseCsv, parseVcf, planImport, readTable, rowsToCustomers } from "./customer-import.js";
import { readXlsx, sheetRows } from "./xlsx-read.js";

test("CSV: quotes, commas inside fields, BOM, CRLF and semicolons", () => {
  const rows = parseCsv('﻿Name,Phone,Notes\r\n"Doe, Jane",555-123-4567,"Says ""hi"""\r\n\r\nBob,,\r\n');
  assert.deepEqual(rows, [["Name", "Phone", "Notes"], ["Doe, Jane", "555-123-4567", 'Says "hi"'], ["Bob", "", ""]]);
  assert.deepEqual(parseCsv("Nom;Prénom;Téléphone\nDupont;Marc;0612345678"), [["Nom", "Prénom", "Téléphone"], ["Dupont", "Marc", "0612345678"]]);
});

test("columns are recognised in common exports", () => {
  const google = ["First Name", "Middle Name", "Last Name", "E-mail 1 - Type", "E-mail 1 - Value", "Phone 1 - Type", "Phone 1 - Value", "Notes", "Group Membership"];
  const g = guessColumns(google);
  assert.equal(g.firstName, 0);
  assert.equal(g.lastName, 2);
  assert.equal(g.email, 4);
  assert.equal(g.phone, 6);
  assert.equal(g.notes, 7);
  assert.equal(g.tags, 8);
  assert.equal(g.name, -1);
  const fr = guessColumns(["Prénom", "Nom", "Téléphone", "Courriel"]);
  assert.deepEqual([fr.firstName, fr.lastName, fr.name, fr.phone, fr.email], [0, 1, -1, 2, 3]);
  const square = guessColumns(["Customer Name", "Mobile Phone", "Email Address"]);
  assert.deepEqual([square.name, square.phone, square.email], [0, 1, 2]);
});

test("files without titles are guessed from the values", () => {
  const t = readTable([["Jane Doe", "555 123 4567", "jane@x.com"], ["Bob", "(555) 222-3333", "bob@x.com"]]);
  assert.equal(t.data.length, 2);
  assert.deepEqual([t.columns.name, t.columns.phone, t.columns.email], [0, 1, 2]);
  const titled = readTable([["Name", "Email"], ["Ann", "ann@x.com"]]);
  assert.equal(titled.data.length, 1);
  assert.equal(titled.columns.email, 1);
});

test("rows become customers; first + last names are joined; empty rows are dropped", () => {
  const cols = guessColumns(["First Name", "Last Name", "Phone", "Email", "Tags"]);
  const out = rowsToCustomers([["Jane", "Doe", "555", "JANE@X.COM", "vip, braids"], ["", "", "", "", ""], ["", "", "5551234567", "", ""]], cols);
  assert.equal(out.length, 2);
  assert.deepEqual(out[0], { name: "Jane Doe", phone: "555", email: "jane@x.com", notes: "", tags: ["vip", "braids"] });
  assert.equal(out[1].name, "5551234567");
});

test("duplicates by email or phone digits are skipped, also inside the file", () => {
  const existing = [{ email: "jane@x.com", phone: "" }, { email: "", phone: "+1 (555) 123-4567" }];
  const plan = planImport([
    { name: "Jane", email: "JANE@x.com" },
    { name: "Same phone", phone: "555.123.4567" },
    { name: "New", phone: "555 999 0000" },
    { name: "New again", phone: "5559990000" },
    { name: "Bad", email: "not-an-email" },
  ], existing);
  assert.deepEqual(plan.fresh.map((c) => c.name), ["New"]);
  assert.equal(plan.duplicates.length, 3);
  assert.equal(plan.invalid.length, 1);
});

test("vCard contacts from a phone", () => {
  const vcf = "BEGIN:VCARD\r\nVERSION:3.0\r\nN:Doe;Jane;;;\r\nFN:Jane Doe\r\nTEL;TYPE=CELL:+1 555 123 4567\r\nEMAIL;TYPE=INTERNET:jane@x.com\r\nEND:VCARD\r\nBEGIN:VCARD\r\nVERSION:2.1\r\nN:Dupont;Marc\r\nitem1.TEL:0612345678\r\nEND:VCARD\r\n";
  const rows = parseVcf(vcf);
  assert.deepEqual(rows[1], ["Jane Doe", "+1 555 123 4567", "jane@x.com", ""]);
  assert.deepEqual(rows[2], ["Marc Dupont", "0612345678", "", ""]);
  const t = readTable(rows);
  assert.equal(rowsToCustomers(t.data, t.columns).length, 2);
});

test("sheet XML: shared strings, inline strings, numbers, skipped cells", () => {
  const xml = '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>'
    + '<row r="2"><c r="A2" t="inlineStr"><is><t>Jos&amp;eacute; &amp; Co</t></is></c><c r="B2"><v>5551234567</v></c><c r="C2" t="s"><v>2</v></c></row></sheetData>';
  assert.deepEqual(sheetRows(xml, ["Name", "Email", "a@b.co"]), [["Name", "", "Email"], ["Jos&eacute; & Co", "5551234567", "a@b.co"]]);
});

// A real .xlsx built here: a zip with deflated XML parts, like Excel writes.
function zip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameBuf = Buffer.from(name);
    const data = zlib.deflateRawSync(Buffer.from(text));
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt16LE(nameBuf.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10); central.writeUInt32LE(data.length, 20); central.writeUInt16LE(nameBuf.length, 28); central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, data);
    centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  const buf = Buffer.concat([...locals, cd, end]);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
}

test("reads the first sheet of an .xlsx file", async () => {
  const file = zip({
    "xl/workbook.xml": '<workbook><sheets><sheet name="Clients" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Type="worksheet" Target="worksheets/clients.xml"/></Relationships>',
    "xl/sharedStrings.xml": "<sst><si><t>Name</t></si><si><t>Phone</t></si><si><r><t>Jane </t></r><r><t>Doe</t></r></si></sst>",
    "xl/worksheets/clients.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>5551234567</v></c></row></sheetData></worksheet>',
  });
  assert.deepEqual(await readXlsx(file), [["Name", "Phone"], ["Jane Doe", "5551234567"]]);
});
