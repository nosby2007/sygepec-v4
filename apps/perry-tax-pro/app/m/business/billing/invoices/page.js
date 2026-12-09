import Link from "next/link";
import Icon from "@/components/Icon";
import InvoiceRow from "@/components/mobile/InvoiceRow";
import BillingButton from "@/components/mobile/BillingButton";
import { money } from "@/lib/billing";
import { iosApp } from "@/lib/auth";
import { loadBilling } from "../load";

export const metadata = { title: "Receipts & invoices" };
export const dynamic = "force-dynamic";

// Every InnovaBook invoice for this workspace, by year, with Stripe's receipt and PDF.
export default async function Page() {
  const b = await loadBilling();
  const byYear = new Map();
  for (const inv of b.invoices) {
    const year = String(inv.created || "").slice(0, 4) || "Other";
    byYear.set(year, [...(byYear.get(year) || []), inv]);
  }
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/billing"><Icon name="back" size={24} /> Receipts</Link></div>
      {b.invoicesFailed && <div className="m-alert info">Your invoices could not be loaded from Stripe just now. Please try again in a moment.</div>}
      {b.invoices.length === 0 ? (
        <div className="m-empty"><Icon name="receipt" size={34} /><b>No invoices yet</b>An invoice is made every month once you are on a paid plan.</div>
      ) : [...byYear.entries()].map(([year, list]) => (
        <section key={year}>
          <div className="m-section" style={{ margin: "18px 0 8px" }}>
            <h2>{year}</h2>
            <span className="m-sub" style={{ margin: 0 }}>{money(list.filter((i) => i.status === "paid").reduce((t, i) => t + i.amountPaid, 0))} paid</span>
          </div>
          <div className="m-list">{list.map((inv) => <InvoiceRow key={inv.id} inv={inv} />)}</div>
        </section>
      ))}
      {b.hasCustomer && !await iosApp() && (
        <div className="m-card m-gap">
          <h3>Name &amp; address on receipts</h3>
          <p>The name, email and address printed on your invoices. They are kept by Stripe.</p>
          <div className="m-gap"><BillingButton body={{ action: "billingPortal" }} label="Change them" icon="edit" className="m-btn ghost" /></div>
        </div>
      )}
      <p className="m-sub" style={{ marginTop: 14 }}>Keep these for your books: your InnovaBook plan is a business expense.</p>
    </main>
  );
}
