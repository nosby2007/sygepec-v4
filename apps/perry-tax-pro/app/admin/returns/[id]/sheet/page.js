import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole, getFirebaseSession } from "@/lib/auth";
import { getReturn, listDocuments } from "@/lib/data";
import { hasFreshGrant } from "@/lib/staff";
import { preparerSheet } from "@/lib/preparer-sheet";
import Icon from "@/components/Icon";
import PrintButton from "./PrintButton";

export const metadata = { title: "Preparer sheet", robots: { index: false, follow: false } };

// One page to key the return into professional tax software: the questionnaire in Form
// 1040 order. Same access as the return page; the document list keeps its sensitive gate.
export default async function Page({ params }) {
  const s = await requireRole("PREPARER");
  const r = await getReturn((await params).id);
  if (!r) notFound();
  const session = await getFirebaseSession();
  const sensitiveOpen = r.preparer_id === s.uid || await hasFreshGrant(session, r.client_id);
  const documents = sensitiveOpen ? await listDocuments(r.id) : [];
  const sheet = preparerSheet(r.intake, { taxYear: Number(r.tax_year) || 2026, documents });

  return (
    <div className="prep-sheet">
      <div className="row between no-print">
        <Link href={`/admin/returns/${r.id}`} className="small muted" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><Icon name="back" size={14} /> Back to the return</Link>
        <PrintButton />
      </div>
      <header className="prep-head">
        <div>
          <div className="kicker">Preparer sheet · Tax year {r.tax_year}</div>
          <h1>{r.client_name}</h1>
          <p className="small muted">Questionnaire answers in Form 1040 order, to key into the tax software. {sheet.counts.forms} form{sheet.counts.forms === 1 ? "" : "s"} entered by the client.</p>
        </div>
        <div className="small muted">{r.client_email}{r.client_phone ? ` · ${r.client_phone}` : ""}</div>
      </header>
      {!sheet.submitted && <div className="alert alert-info small"><Icon name="info" size={15} />The client has not submitted the questionnaire yet: answers may be incomplete.</div>}

      {sheet.sections.map((sec, index) => (
        <section key={sec.key} className="prep-section">
          <h2>{index + 1}. {sec.title}</h2>
          {sec.rows?.length > 0 && <dl className="prep-rows">{sec.rows.map((row) => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>}
          {sec.items?.map((item, k) => (
            <div key={k} className="prep-item">
              <h3>{item.heading}{item.documentLinked ? <span className="pill">document attached</span> : null}</h3>
              {item.rows.length ? <dl className="prep-rows">{item.rows.map((row) => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl> : <p className="small muted">No amounts entered.</p>}
            </div>
          ))}
          {!sec.rows?.length && !sec.items?.length && sec.empty && <p className="small muted">{sec.empty}</p>}
          {sec.note && <p className="small muted">{sec.note}</p>}
        </section>
      ))}

      <section className="prep-section">
        <h2>{sheet.sections.length + 1}. Documents received</h2>
        {!sensitiveOpen ? <p className="small muted">Open the client&apos;s documents from the return page (with a reason) to list them here.</p>
          : sheet.documents.length ? <ul className="prep-docs">{sheet.documents.map((d, k) => <li key={k}><b>{d.type}</b>{d.name ? ` · ${d.name}` : ""}</li>)}</ul>
          : <p className="small muted">No document uploaded yet.</p>}
      </section>
      <p className="small muted prep-foot">SSNs and bank accounts show the last 4 digits only. Full numbers: the client&apos;s documents and the protected Bank details panel.</p>
    </div>
  );
}
