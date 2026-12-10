import Link from "next/link";
import { getFirebaseSession } from "@/lib/auth";
import { loadTaxesAndBooks } from "@/lib/mobile-money";
import Icon from "@/components/Icon";
import { dollars, shortDay } from "@/components/mobile/format";
import StartReturn from "@/components/mobile/StartReturn";

export const metadata = { title: "Taxes & books" };
export const dynamic = "force-dynamic";

const Row = ({ href, icon, title, text }) => (
  <Link className="m-row" href={href}>
    <div className="m-row-icon"><Icon name={icon} size={24} /></div>
    <div className="m-row-text"><b>{title}</b><span>{text}</span></div>
    <Icon name="chevron" size={20} className="m-chev" />
  </Link>
);

// Taxes and bookkeeping in the business app: the year so far, what to keep aside for
// estimated tax, and the business tax return with its next step.
export default async function Page() {
  const t = await loadTaxesAndBooks(await getFirebaseSession());
  const r = t.reserve;
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/profile"><Icon name="back" size={24} /> Taxes &amp; books</Link></div>

      <div className="m-hero">
        <h3>{t.year} so far</h3>
        <p>From your books: payments taken in the app, invoices paid online and what you add by hand.</p>
        <div className="m-stats" style={{ borderColor: "rgba(16,32,64,.15)" }}>
          <div><span>Income</span><b>{dollars(t.books.incomeCents, t.currency)}</b></div>
          <div><span>Expenses</span><b>{dollars(t.books.expenseCents, t.currency)}</b></div>
          <div><span>Profit</span><b>{dollars(t.books.netCents, t.currency)}</b></div>
        </div>
      </div>

      {r && (
        <div className="m-card">
          <div className="m-card-row">
            <span className="m-orb blue"><Icon name="wallet" size={26} /></span>
            <div style={{ flex: 1 }}>
              <h3>Keep {dollars(r.setAsideCents, t.currency)} aside</h3>
              <p>Estimated tax for {r.period.label} ({r.defaultPercent}% of {dollars(r.incomeCents, t.currency)} income). Next IRS payment due {r.period.due}.</p>
            </div>
          </div>
        </div>
      )}

      {t.us && <div className="m-section"><h2>Business tax return</h2></div>}
      {t.returns.map((x) => (
        <div key={x.id} className="m-card">
          <div className="m-card-row">
            <span className={`m-orb ${x.accepted ? "" : "blue"}`} style={x.accepted ? { color: "var(--green)" } : undefined}><Icon name={x.accepted ? "check" : "file"} size={26} /></span>
            <div style={{ flex: 1 }}>
              <h3>{x.taxYear} · {x.form}</h3>
              <p>{x.status}{x.due ? ` · due ${x.due}` : ""}</p>
              {x.sign && <p><b>Next:</b> your preparer will send {x.sign} for you to sign.</p>}
            </div>
          </div>
        </div>
      ))}
      {t.waiting.map((x) => (
        <div key={x.id} className="m-card"><h3>{x.taxYear} return requested</h3><p>Sent to your preparer on {shortDay(x.sentAt)}. They will review your books and contact you.</p></div>
      ))}
      {t.canStart && <StartReturn year={t.canStart} />}

      <div className="m-section"><h2>Books</h2></div>
      <div className="m-list">
        <Row href="/portal/business" icon="book" title="Bookkeeping" text={`${t.books.count} entries this year. Add income, expenses and receipts.`} />
        <Row href="/portal/business/accounting" icon="bars" title="Accounting & year-end" text="Reconcile, correct entries and send the year to your preparer." />
        {t.us && <Row href="/portal/business/plan" icon="percent" title="Tax set-aside rates" text="Choose how much of each payment to keep for taxes." />}
      </div>
    </main>
  );
}
