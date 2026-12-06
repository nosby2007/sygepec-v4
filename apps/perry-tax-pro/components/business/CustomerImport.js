"use client";
import { useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { IMPORT_FIELDS, IMPORT_MAX_ROWS, SAMPLE_CSV, parseCsv, parseVcf, readTable, rowsToCustomers } from "@/lib/customer-import";

// Import clients from a file the owner already has: an Excel sheet (.xlsx), a CSV export
// from another booking app or Google Contacts, or the phone's contacts (.vcf). The file
// is read here in the browser; only the clients go to the server, 400 at a time.
// variant "portal" (website) or "mobile" (app) only changes the styling.
const CHUNK = 400;
const STYLES = {
  portal: { btn: "btn btn-primary", ghost: "btn btn-ghost btn-sm", input: "select", field: "field", error: "alert alert-error", ok: "alert alert-success", hint: "hint", grid: "form-grid" },
  mobile: { btn: "m-btn", ghost: "m-btn small ghost", input: "m-input", field: "m-field", error: "m-alert", ok: "m-alert ok", hint: "m-sub", grid: "" },
};

async function readFile(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xls")) throw new Error("This is an old Excel file (.xls). In Excel, choose File › Save As › Excel Workbook (.xlsx) or CSV, then pick the new file.");
  if (name.endsWith(".xlsx")) {
    const { readXlsx } = await import("@/lib/xlsx-read");
    return readXlsx(await file.arrayBuffer());
  }
  if (name.endsWith(".numbers")) throw new Error("In Numbers, choose File › Export To › CSV, then pick the new file.");
  const text = await file.text();
  if (name.endsWith(".vcf") || /^BEGIN:VCARD/i.test(text.trimStart())) return parseVcf(text);
  return parseCsv(text);
}

export default function CustomerImport({ variant = "portal", onDone }) {
  const s = STYLES[variant];
  const [table, setTable] = useState(null);
  const [columns, setColumns] = useState(null);
  const [state, setState] = useState({});

  const customers = useMemo(() => (table && columns ? rowsToCustomers(table.data, columns) : []), [table, columns]);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setState({ reading: true });
    try {
      const rows = await readFile(file);
      if (rows.length === 0) throw new Error("This file is empty.");
      const t = readTable(rows);
      setTable({ ...t, fileName: file.name });
      setColumns(t.columns);
      setState({});
    } catch (err) {
      setState({ error: err.message || "This file could not be read. Save it as CSV and try again." });
    }
  };

  const sample = () => {
    const url = URL.createObjectURL(new Blob([SAMPLE_CSV], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "clients-example.csv" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const run = async () => {
    const total = { added: 0, skipped: 0, invalid: 0 };
    setState({ busy: true, done: 0 });
    try {
      for (let i = 0; i < customers.length; i += CHUNK) {
        const res = await fetch("/api/business/growth", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "importCustomers", customers: customers.slice(i, i + CHUNK) }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "The import stopped. Clients added so far are kept.");
        for (const k of Object.keys(total)) total[k] += data.result?.[k] || 0;
        setState({ busy: true, done: Math.min(customers.length, i + CHUNK) });
      }
      setState({ result: total });
      setTable(null);
      onDone?.(total);
    } catch (err) {
      setState({ error: err.message, result: total.added ? total : null });
      if (total.added) onDone?.(total);
    }
  };

  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  return (
    <div className="stack-sm">
      {state.result && (
        <div className={s.ok}>
          <Icon name="check" size={16} /> {plural(state.result.added, "client")} added.
          {state.result.skipped > 0 && ` ${plural(state.result.skipped, "client")} already in your book were skipped.`}
          {state.result.invalid > 0 && ` ${state.result.invalid} line${state.result.invalid === 1 ? "" : "s"} could not be used (missing name or bad email).`}
        </div>
      )}
      {state.error && <div className={s.error}><Icon name="alert" size={16} /> {state.error}</div>}

      {!table && (
        <>
          <p className={s.hint} style={{ margin: 0 }}>
            Pick an Excel file (.xlsx), a CSV, or your phone contacts (.vcf). A first line with titles like Name, Phone, Email helps,
            but isn&rsquo;t required. Exports from Google Contacts, Square, Vagaro, Booksy and Fresha work as they are.
          </p>
          <label className={s.btn} style={{ cursor: "pointer", textAlign: "center" }}>
            <Icon name="upload" size={18} /> {state.reading ? "Reading the file…" : "Choose a file"}
            <input type="file" hidden accept=".csv,.txt,.tsv,.xlsx,.xls,.vcf,.numbers,text/csv,text/vcard,text/x-vcard,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" onChange={pick} disabled={state.reading} />
          </label>
          <button type="button" className={s.ghost} onClick={sample}><Icon name="download" size={16} /> Download an example file</button>
          <p className={s.hint} style={{ margin: 0 }}>
            Phone contacts: on iPhone, open a contact list in iCloud.com and export a vCard; on Android, Contacts › Settings › Export to a .vcf file.
          </p>
        </>
      )}

      {table && columns && (
        <>
          <p style={{ margin: 0 }}><b>{table.fileName}</b>: {plural(customers.length, "client")} found{table.truncated ? ` (only the first ${IMPORT_MAX_ROWS} lines)` : ""}.</p>
          <p className={s.hint} style={{ margin: 0 }}>Check which column is which. Leave a field on &ldquo;Not in my file&rdquo; when you don&rsquo;t have it.</p>
          <div className={s.grid}>
            {IMPORT_FIELDS.map((f) => (
              <label key={f.key} className={s.field}>
                <span>{f.label}</span>
                <select className={s.input} value={columns[f.key]} onChange={(e) => setColumns({ ...columns, [f.key]: Number(e.target.value) })}>
                  <option value={-1}>Not in my file</option>
                  {table.header.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                </select>
              </label>
            ))}
          </div>
          {customers.length > 0 ? (
            <div>
              <b className="small">First clients:</b>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {customers.slice(0, 5).map((c, i) => <li key={i} className="small">{c.name}{c.phone ? ` · ${c.phone}` : ""}{c.email ? ` · ${c.email}` : ""}</li>)}
              </ul>
            </div>
          ) : <div className={s.error}>No client found with these columns. Choose at least the name, phone or email column.</div>}
          <p className={s.hint} style={{ margin: 0 }}>Clients already in your book (same email or phone) are skipped. Imported clients are not signed up for promotions: tick that later for those who agreed.</p>
          <button type="button" className={s.btn} disabled={state.busy || customers.length === 0} onClick={run}>
            {state.busy ? `Adding… ${state.done} / ${customers.length}` : `Add ${plural(customers.length, "client")}`}
          </button>
          <button type="button" className={s.ghost} disabled={state.busy} onClick={() => { setTable(null); setState({}); }}>Choose another file</button>
        </>
      )}
    </div>
  );
}
