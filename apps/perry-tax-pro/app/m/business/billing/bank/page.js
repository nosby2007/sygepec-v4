import Link from "next/link";
import Icon from "@/components/Icon";
import BillingButton from "@/components/mobile/BillingButton";
import { getFirebaseSession } from "@/lib/auth";
import { syncConnect } from "@/lib/connect";
import { paymentsReady } from "@/lib/payments";

export const metadata = { title: "Bank & payouts" };
export const dynamic = "force-dynamic";

// Where clients' card payments go: the business's own Stripe account and bank.
export default async function Page() {
  const session = await getFirebaseSession();
  const ready = await paymentsReady().catch(() => false);
  // Read fresh from Stripe: the owner may just be back from Stripe's onboarding.
  const payout = ready ? await syncConnect(session.uid).catch(() => null) : null;
  const on = Boolean(payout?.chargesEnabled);
  const status = on ? (payout.payoutsEnabled ? ["ok", "Active"] : ["warn", "Payouts pending"]) : payout?.stripeAccountId ? ["warn", "Setup not finished"] : ["bad", "Not connected"];
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/billing"><Icon name="back" size={24} /> Bank &amp; payouts</Link></div>
      {!ready ? <div className="m-alert info">Online payments are being set up.</div> : (
        <>
          <div className="m-card">
            <div className="m-card-row" style={{ alignItems: "center" }}><h3>Get paid by card</h3><span className={`m-pill ${status[0]}`}><i />{status[1]}</span></div>
            <p className="m-gap">{on
              ? "Clients pay deposits, checkouts and invoices by card, Apple Pay, Google Pay or Cash App Pay. The money lands in your bank, usually within 2 business days."
              : "Add your bank once and clients can pay you by card, Apple Pay, Google Pay or Cash App Pay. It takes about 5 minutes on Stripe's secure page."}</p>
            {payout?.requirementsDue > 0 && <div className="m-alert info">Stripe needs {payout.requirementsDue} more detail{payout.requirementsDue === 1 ? "" : "s"} before it can pay you out.</div>}
            <div className="m-btns m-gap">
              {(!on || payout?.requirementsDue > 0) && <BillingButton body={{ action: "connect" }} label={payout?.stripeAccountId ? "Continue setup" : "Add my bank"} icon="bank" />}
              {payout?.detailsSubmitted && <BillingButton body={{ action: "payouts" }} label="Payouts and bank account" icon="wallet" className="m-btn ghost" />}
            </div>
          </div>
          {!on && (
            <div className="m-card">
              <h3>What Stripe asks for</h3>
              <ul className="m-ticks">
                <li><Icon name="check" size={16} /> You: name, date of birth, home address, last 4 of your SSN</li>
                <li><Icon name="check" size={16} /> Your business: no LLC? Choose Individual / sole proprietor</li>
                <li><Icon name="check" size={16} /> Where to send your money: a bank account or a debit card</li>
              </ul>
            </div>
          )}
          <div className="m-list">
            <Link className="m-row" href="/portal/business/plan#payout-card"><div className="m-row-icon"><Icon name="percent" size={22} /></div><div className="m-row-text"><b>Deposits &amp; tax set-aside</b><span>Booking deposits and money kept aside for taxes</span></div><Icon name="chevron" size={20} className="m-chev" /></Link>
          </div>
          <p className="m-sub" style={{ marginTop: 14 }}>The money goes straight to your bank, never through InnovaBook. Stripe&apos;s standard card fee applies; InnovaBook adds no fee.</p>
        </>
      )}
    </main>
  );
}
