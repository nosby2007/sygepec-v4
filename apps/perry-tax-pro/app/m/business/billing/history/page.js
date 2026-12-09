import Link from "next/link";
import Icon from "@/components/Icon";
import InvoiceRow from "@/components/mobile/InvoiceRow";
import { money, splitInvoices } from "@/lib/billing";
import { loadBilling, longDate } from "../load";

export const metadata = { title: "Your billing" };
export const dynamic = "force-dynamic";

const TABS = [["next", "Next payment"], ["overdue", "Overdue"], ["history", "History"]];

export default async function Page({ searchParams }) {
  const asked = (await searchParams)?.tab;
  const tab = TABS.some(([k]) => k === asked) ? asked : "next";
  const b = await loadBilling();
  const { next, overdue, history } = splitInvoices(b.invoices, b.summary);
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/billing"><Icon name="back" size={24} /> Your billing</Link></div>
      <nav className="m-seg" aria-label="Billing">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/m/business/billing/history?tab=${k}`} aria-current={tab === k ? "page" : undefined} replace>
            {label}{k === "overdue" && overdue.length > 0 ? ` (${overdue.length})` : ""}
          </Link>
        ))}
      </nav>
      {b.invoicesFailed && <div className="m-alert info">Your invoices could not be loaded from Stripe just now. Please try again in a moment.</div>}

      {tab === "next" && (next ? (
        <div className="m-card">
          <h3>Subscription plan</h3>
          <p>Billing cycle ends {longDate(next.date)}</p>
          <div className="m-card m-gap" style={{ background: "var(--surface-3)", boxShadow: "none", marginBottom: 0 }}>
            <b style={{ fontSize: 18 }}>InnovaBook {next.name} · 1 month</b>
            <p style={{ marginTop: 8 }}><span className={`m-pill ${b.summary.state === "past_due" ? "bad" : "warn"}`}><i />{b.summary.state === "past_due" ? "Retrying" : "Upcoming"}</span></p>
            <p style={{ marginTop: 8, color: "var(--text)" }}><b style={{ fontSize: 26 }}>{money(next.cents)}</b> <span className="m-sub" style={{ margin: 0 }}>before any sales tax</span></p>
            <p>Next payment · {longDate(next.date)}</p>
          </div>
        </div>
      ) : (
        <div className="m-empty">
          <Icon name="calendar" size={34} />
          <b>No payment scheduled</b>
          {b.summary.state === "ending" ? `Your plan ends on ${longDate(b.summary.date)} and will not renew.` : b.summary.state === "trial" ? `You are on your free trial until ${longDate(b.summary.date)}. Nothing is charged until you choose a plan.` : "Choose a plan to keep using every feature."}
          <Link className="m-btn m-gap" href="/m/business/billing/subscription">See plans</Link>
        </div>
      ))}

      {tab === "overdue" && (overdue.length ? (
        <div className="m-list">{overdue.map((inv) => <InvoiceRow key={inv.id} inv={inv} />)}</div>
      ) : (
        <div className="m-empty"><Icon name="check" size={34} /><b>All good!</b>You don&apos;t have any overdue payments.</div>
      ))}

      {tab === "history" && (history.length ? (
        <div className="m-list">{history.map((inv) => <InvoiceRow key={inv.id} inv={inv} />)}</div>
      ) : (
        <div className="m-empty"><Icon name="history" size={34} /><b>No payments yet</b>Your paid InnovaBook invoices will appear here.</div>
      ))}
    </main>
  );
}
