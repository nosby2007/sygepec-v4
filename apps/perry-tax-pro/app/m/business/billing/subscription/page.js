import Link from "next/link";
import Icon from "@/components/Icon";
import PlanCard from "@/components/mobile/PlanCard";
import BillingButton from "@/components/mobile/BillingButton";
import { BUSINESS_PLANS, money } from "@/lib/billing";
import { PLAN_HIGHLIGHTS, PLAN_ORDER } from "@/lib/plans";
import WebPlansLink from "@/components/mobile/WebPlansLink";
import { iosApp } from "@/lib/auth";
import { loadBilling, longDate } from "../load";

export const metadata = { title: "My plan" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const b = await loadBilling();
  const s = b.summary;
  const subscribed = ["active", "ending", "past_due"].includes(s.state);
  // The iOS apps show the plan and let it be stopped, but sell nothing (lib/app-mode.js).
  if (await iosApp()) {
    return (
      <main className="m-main">
        <div className="m-head"><Link className="m-back" href="/m/business/billing"><Icon name="back" size={24} /> My plan</Link></div>
        <PlanCard summary={s}>
          {subscribed && s.state !== "ending" && (
            <div className="m-gap">
              <BillingButton body={{ action: "cancelPlan" }} label="Stop renewing" className="m-btn danger" busyLabel="Saving…"
                confirm={`Cancel your ${s.name} plan? You keep every feature until ${longDate(s.date)}, then it stops renewing.`}
                ok="Your plan will end at the close of this billing period." />
            </div>
          )}
        </PlanCard>
        <WebPlansLink label={subscribed ? "Change plan or card on our website" : "See plans on our website"} />
        <p className="m-sub">Plans are bought and changed on the InnovaBook website, which opens in Safari.</p>
      </main>
    );
  }
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/billing"><Icon name="back" size={24} /> My plan</Link></div>
      <PlanCard summary={s}>
        {subscribed && (
          <div className="m-gap">
            {s.state === "ending"
              ? <BillingButton body={{ action: "resumePlan" }} label="Keep my plan" className="m-btn" ok="Your plan will keep renewing." busyLabel="Saving…" />
              : <BillingButton body={{ action: "cancelPlan" }} label="Stop renewing" className="m-btn danger" busyLabel="Saving…"
                  confirm={`Cancel your ${s.name} plan? You keep every feature until ${longDate(s.date)}, then it stops renewing.`}
                  ok="Your plan will end at the close of this billing period." />}
          </div>
        )}
      </PlanCard>
      {!b.ready && <div className="m-alert info">Online payments are being set up. Your plan can be chosen soon.</div>}

      <div className="m-section"><h2>{subscribed ? "Change your plan" : "Choose a plan"}</h2></div>
      {PLAN_ORDER.map((key) => {
        const p = BUSINESS_PLANS[key];
        const mine = subscribed && s.plan === key;
        return (
          <div key={key} className={`m-card${mine ? " m-plan-mine" : ""}`}>
            <div className="m-card-row" style={{ alignItems: "baseline" }}>
              <h3>{p.name}</h3>
              <span><b style={{ fontSize: 22 }}>{money(p.cents)}</b><span className="m-sub" style={{ margin: 0 }}> / mo</span></span>
            </div>
            <ul className="m-ticks">{PLAN_HIGHLIGHTS[key].map((h) => <li key={h}><Icon name="check" size={16} /> {h}</li>)}</ul>
            {mine
              ? <span className="m-pill ok"><i />Your plan</span>
              : b.ready && <BillingButton body={{ action: "plan", plan: key }} label={subscribed ? `Switch to ${p.name}` : `Choose ${p.name}`} className={`m-btn${subscribed ? " ghost" : ""}`}
                  confirm={subscribed ? `Switch to ${p.name} for ${money(p.cents)} a month? The difference for this month is prorated on your next invoice.` : undefined}
                  ok={`Switched to ${p.name}.`} />}
          </div>
        );
      })}
      <p className="m-sub"><Icon name="lock" size={12} /> Billed monthly by card through Stripe. Cancel any time; you keep access until the end of the paid month. Exporting your data is always free.</p>
    </main>
  );
}
