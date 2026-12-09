import Link from "next/link";
import Icon from "@/components/Icon";
import PlanCard from "@/components/mobile/PlanCard";
import { splitInvoices } from "@/lib/billing";
import { getPayout } from "@/lib/connect";
import { iosApp } from "@/lib/auth";
import { plansOnWeb } from "@/lib/app-mode";
import { loadBilling } from "./load";

export const metadata = { title: "Plan & payments" };
export const dynamic = "force-dynamic";

const Row = ({ href, icon, title, text }) => (
  <Link className="m-row" href={href}>
    <div className="m-row-icon"><Icon name={icon} size={24} /></div>
    <div className="m-row-text"><b>{title}</b>{text && <span>{text}</span>}</div>
    <Icon name="chevron" size={20} className="m-chev" />
  </Link>
);

export default async function Page() {
  const b = await loadBilling();
  const ios = await iosApp();
  const payout = b.ready ? await getPayout(b.session.uid).catch(() => null) : null;
  const { overdue, history } = splitInvoices(b.invoices, b.summary);
  const card = b.card ? `${b.card.brand ? b.card.brand[0].toUpperCase() + b.card.brand.slice(1) : "Card"} ending ${b.card.last4}` : b.hasCustomer ? "Card on file with Stripe" : "Added when you choose a plan";
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/profile"><Icon name="back" size={24} /> Plan &amp; payments</Link></div>
      {b.summary.state === "past_due" && (ios
        ? <div className="m-alert">Your last plan payment failed. <a href={plansOnWeb()} target="_blank" rel="noopener noreferrer">Update your card on our website</a> to keep your plan.</div>
        : <div className="m-alert">Your last payment failed. <Link href="/m/business/billing/payment">Update your card</Link> to keep your plan.</div>)}
      {overdue.length > 0 && b.summary.state !== "past_due" && <div className="m-alert">You have {overdue.length} unpaid invoice{overdue.length === 1 ? "" : "s"}. <Link href="/m/business/billing/history?tab=overdue">See them</Link></div>}
      <PlanCard summary={b.summary} href="/m/business/billing/subscription" />

      <div className="m-list">
        <Row href="/m/business/billing/subscription" icon="sparkle" title="My plan" text={ios ? "Your plan and when it renews" : "What you pay for, switch or stop"} />
        <Row href="/m/business/billing/history" icon="history" title="Payments" text={overdue.length ? `${overdue.length} to pay · what is coming up and what you paid` : "What is coming up and what you paid"} />
        <Row href="/m/business/billing/invoices" icon="receipt" title="Receipts & invoices" text={history.length ? `${history.length} receipt${history.length === 1 ? "" : "s"} for your books, as PDF` : "PDF receipts for your books"} />
        {!ios && <Row href="/m/business/billing/payment" icon="card" title="Card on file" text={card} />}
        <Row href="/m/business/billing/bank" icon="bank" title="Getting paid by clients" text={payout?.chargesEnabled ? (payout.payoutsEnabled ? "Clients pay you by card · payouts on" : "Card payments on · payouts pending") : "Add your bank to take card payments"} />
      </div>
      <p className="m-sub" style={{ marginTop: 16 }}>{ios ? "Your plan and card are managed on the InnovaBook website. " : "Your InnovaBook plan is billed monthly by card through Stripe. "}Client payments go straight to your own bank, never through us.</p>
    </main>
  );
}
