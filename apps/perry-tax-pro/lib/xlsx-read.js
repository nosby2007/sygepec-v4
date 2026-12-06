// Reads the first sheet of an Excel .xlsx file into rows of text, without a library.
// An .xlsx file is a zip of XML files: we find the sheet and the shared strings in the
// zip, inflate them with the browser's DecompressionStream, and read the cells.
// The old binary .xls format is not supported: the owner saves it as .xlsx or CSV.

const td = new TextDecoder();

function zipEntries(buf) {
  const view = new DataView(buf);
  // End of central directory: the last record of the zip, within its last 64 KB.
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("This file is not a valid Excel file.");
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const entries = new Map();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) break;
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = td.decode(new Uint8Array(buf, p + 46, nameLen));
    entries.set(name, { method, size, local });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function readEntry(buf, entry) {
  const view = new DataView(buf);
  const start = entry.local + 30 + view.getUint16(entry.local + 26, true) + view.getUint16(entry.local + 28, true);
  const bytes = new Uint8Array(buf, start, entry.size);
  if (entry.method === 0) return td.decode(bytes);
  if (entry.method !== 8) throw new Error("This Excel file uses a format we can't read. Save it as CSV and try again.");
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return td.decode(await new Response(stream).arrayBuffer());
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decodeXml = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
  if (e[0] === "#") return String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return ENTITIES[e] ?? m;
});
// The visible text of a string item: plain <t> or rich text runs <r><t>.
const textOf = (xml) => decodeXml([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));

const colIndex = (ref) => {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, "")) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

// Cells of one sheet's XML, using the shared strings table.
export function sheetRows(sheetXml, shared = []) {
  const rows = [];
  for (const [, rowXml] of sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const m of rowXml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = m[1];
      const body = m[2] || "";
      const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
      const type = /\bt="(\w+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let value = "";
      if (type === "s") value = shared[Number(v)] ?? "";
      else if (type === "inlineStr") value = textOf(body);
      else if (v != null) value = decodeXml(v);
      const i = ref ? colIndex(ref) : row.length;
      while (row.length < i) row.push("");
      row[i] = value.trim();
    }
    if (row.some(Boolean)) rows.push(row);
  }
  return rows;
}

export function sharedStrings(xml) {
  return [...String(xml || "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
}

export async function readXlsx(buf) {
  const entries = zipEntries(buf);
  // The first sheet in the workbook's order, through its relationship id.
  let sheetPath = "xl/worksheets/sheet1.xml";
  const workbook = entries.get("xl/workbook.xml") && await readEntry(buf, entries.get("xl/workbook.xml"));
  const rels = entries.get("xl/_rels/workbook.xml.rels") && await readEntry(buf, entries.get("xl/_rels/workbook.xml.rels"));
  const rid = workbook && /<sheet\b[^>]*\br:id="([^"]+)"/.exec(workbook)?.[1];
  const target = rid && rels && new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(rels)?.[1];
  const target2 = rid && rels && !target && new RegExp(`<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${rid}"`).exec(rels)?.[1];
  const t = target || target2;
  if (t) sheetPath = t.startsWith("/") ? t.slice(1) : `xl/${t}`;
  if (!entries.has(sheetPath)) sheetPath = [...entries.keys()].find((k) => /^xl\/worksheets\/[^/]+\.xml$/.test(k));
  if (!sheetPath) throw new Error("No sheet found in this Excel file.");
  const strings = entries.get("xl/sharedStrings.xml") ? sharedStrings(await readEntry(buf, entries.get("xl/sharedStrings.xml"))) : [];
  return sheetRows(await readEntry(buf, entries.get(sheetPath)), strings);
}
