import Icon from "@/components/Icon";
import { INVOICE_STATUS, money } from "@/lib/billing";

const shortDate = (iso) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");

// One InnovaBook invoice: period, amount, status, and Stripe's receipt and PDF.
export default function InvoiceRow({ inv }) {
  const status = INVOICE_STATUS[inv.status] || { label: inv.status, tone: "muted" };
  const amount = inv.status === "paid" ? inv.amountPaid : inv.amountDue;
  const period = inv.periodStart && inv.periodEnd ? `${shortDate(inv.periodStart)} – ${shortDate(inv.periodEnd)}` : shortDate(inv.created);
  return (
    <div className="m-invoice">
      <div className="m-card-row" style={{ alignItems: "center" }}>
        <div style={{ minWidth: 0 }}>
          <b>{money(amount)}</b>
          <small>{inv.number ? `Invoice ${inv.number}` : "Invoice"} · {inv.paidAt ? `paid ${shortDate(inv.paidAt)}` : shortDate(inv.created)}</small>
        </div>
        <span className={`m-pill ${status.tone}`}><i />{status.label}</span>
      </div>
      <p>{period}</p>
      {(inv.hostedUrl || inv.pdfUrl) && (
        <div className="m-invoice-links">
          {inv.hostedUrl && <a href={inv.hostedUrl} target="_blank" rel="noopener noreferrer"><Icon name={inv.status === "open" ? "card" : "receipt"} size={16} /> {inv.status === "open" ? "Pay now" : "View"}</a>}
          {inv.pdfUrl && <a href={inv.pdfUrl} target="_blank" rel="noopener noreferrer"><Icon name="download" size={16} /> PDF</a>}
        </div>
      )}
    </div>
  );
}
