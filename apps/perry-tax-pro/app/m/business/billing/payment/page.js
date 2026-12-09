import Link from "next/link";
import Icon from "@/components/Icon";
import BillingButton from "@/components/mobile/BillingButton";
import { redirect } from "next/navigation";
import { iosApp } from "@/lib/auth";
import { loadBilling } from "../load";

export const metadata = { title: "Card on file" };
export const dynamic = "force-dynamic";

const BRANDS = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", diners: "Diners Club", jcb: "JCB", unionpay: "UnionPay" };

// The card the InnovaBook plan is charged to. Card numbers are never typed into the app:
// changes happen on Stripe's secure page.
export default async function Page() {
  if (await iosApp()) redirect("/m/business/billing"); // no card step in the iOS apps (lib/app-mode.js)
  const b = await loadBilling();
  const c = b.card;
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/billing"><Icon name="back" size={24} /> Card on file</Link></div>
      {b.summary.state === "past_due" && <div className="m-alert">Your last payment failed. Update your card and Stripe will try again.</div>}
      {c ? (
        <div className="m-paycard">
          <div className="m-card-row"><span>{BRANDS[c.brand] || "Card"}</span>{c.wallet && <small>{c.wallet === "apple_pay" ? "Apple Pay" : c.wallet === "google_pay" ? "Google Pay" : ""}</small>}</div>
          <b>•••• •••• •••• {c.last4}</b>
          <small>Expires {String(c.expMonth).padStart(2, "0")}/{String(c.expYear).slice(-2)}</small>
        </div>
      ) : (
        <div className="m-card"><h3>{b.hasCustomer ? "Card on file" : "No card yet"}</h3><p>{b.hasCustomer ? "Your plan is charged to the card you gave Stripe." : "Your card is added on Stripe's secure page when you choose a plan."}</p></div>
      )}
      {b.hasCustomer ? (
        <div className="m-btns m-gap">
          <BillingButton body={{ action: "billingPortal", flow: "card" }} label={c ? "Change card" : "Add a card"} icon="card" />
          <BillingButton body={{ action: "billingPortal" }} label="Billing details" icon="edit" className="m-btn ghost" />
        </div>
      ) : (
        <Link className="m-btn m-gap" href="/m/business/billing/subscription">Choose a plan</Link>
      )}
      <p className="m-sub" style={{ marginTop: 16 }}><Icon name="lock" size={12} /> Card details are entered on Stripe&apos;s secure page and never stored by InnovaBook.</p>
    </main>
  );
}
