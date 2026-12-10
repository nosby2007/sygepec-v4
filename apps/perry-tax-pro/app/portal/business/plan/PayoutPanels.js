"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { useCountry, useMoney } from "@/components/CurrencyProvider";
import { COUNTRIES } from "@/lib/regions";

async function post(body) {
  const res = await fetch("/api/payments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

// Connects the business's own Stripe account and bank, through Stripe's onboarding.
export function PayoutCard({ payout }) {
  const [state, setState] = useState({});
  const go = async (action) => {
    setState({ busy: action });
    try {
      const { url } = await post({ action });
      window.location.assign(url);
    } catch (error) {
      setState({ error: error.message });
    }
  };
  const ready = payout?.chargesEnabled;
  // Outside the US: the business's own country on Stripe's form, no SSN, no Cash App Pay.
  const code = useCountry();
  const country = COUNTRIES[code] || COUNTRIES.US;
  const us = code === "US";
  const methods = us ? "card, Apple Pay, Google Pay or Cash App Pay" : "card, Apple Pay or Google Pay";
  if (!country.stripe && !payout?.stripeAccountId) {
    return (
      <div className="card stack-sm" id="payout-card">
        <div className="card-title"><div className="kicker"><Icon name="bank" size={14} /> Get paid online</div><span className="badge s-REQUESTED">Not available yet</span></div>
        <p className="small" style={{ margin: 0 }}>Online card payments through our partner Stripe are not available in {country.label} yet. Bookings, reminders, your books and checkout with cash or other payments (transfer, mobile money) work as usual: record them under Get paid.</p>
      </div>
    );
  }
  return (
    <div className="card stack-sm" id="payout-card">
      <div className="card-title">
        <div className="kicker"><Icon name="bank" size={14} /> Get paid online</div>
        <span className={`badge ${ready ? "s-ACCEPTED" : "s-REQUESTED"}`}>{ready ? (payout.payoutsEnabled ? "Active" : "Payments on, payouts pending") : payout?.stripeAccountId ? "Setup not finished" : "Not connected"}</span>
      </div>
      <p className="small" style={{ margin: 0 }}>
        {ready
          ? `Clients can pay deposits and invoices by ${methods}. The money lands in your bank account, usually within ${us ? "2" : "a few"} business days.`
          : `Add your bank once and clients can pay you by ${methods}. It takes about 5 minutes on our payment partner Stripe's secure page:`}
      </p>
      {!ready && !us && (
        <ol className="small" style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
          <li><b>You</b>: name, date of birth and an ID document (to confirm it is you).</li>
          <li><b>Your business</b>: its registration in {country.label}{code === "AE" ? " (a UAE trade license, mainland or free zone; Stripe does not accept UAE businesses without one yet)" : ""}. Your InnovaBook page works as the website.</li>
          <li><b>Where to send your money</b>: your bank account in {country.label}, paid out in {country.currency}.</li>
        </ol>
      )}
      {!ready && us && (
        <ol className="small" style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
          <li><b>You</b>: name, date of birth, home address and the last 4 digits of your SSN (to confirm it is you).</li>
          <li><b>Your business</b>: no LLC? Choose <i>Individual / sole proprietor</i>. Your InnovaBook page works as the website.</li>
          <li><b>Where to send your money</b>: your bank account, or a debit card.</li>
        </ol>
      )}
      {payout?.requirementsDue > 0 && <div className="alert alert-info"><Icon name="info" size={16} />Stripe needs {payout.requirementsDue} more detail{payout.requirementsDue === 1 ? "" : "s"} before it can pay you out.</div>}
      <div className="row">
        {(!ready || payout?.requirementsDue > 0) && <button type="button" id="connect-bank" className="btn btn-primary" disabled={!!state.busy} onClick={() => go("connect")}><Icon name="bank" size={15} /> {payout?.stripeAccountId ? "Continue setup" : "Add my bank"}</button>}
        {payout?.detailsSubmitted && <button type="button" className="btn btn-ghost" disabled={!!state.busy} onClick={() => go("payouts")}>Payouts and bank account</button>}
      </div>
      <span className="hint">The money goes straight to your bank, never through us. Stripe&apos;s standard card fee applies to each payment; InnovaBook adds no fee.</span>
      {state.error && <div className="alert alert-error"><Icon name="alert" size={16} />{state.error}</div>}
    </div>
  );
}

// What to keep for the next IRS estimated payment, and the default rate.
export function ReserveCard({ reserve }) {
  const router = useRouter();
  const [percent, setPercent] = useState(String(reserve.defaultPercent));
  const [state, setState] = useState({});
  const save = async () => {
    setState({ busy: true });
    try {
      await post({ action: "taxRates", defaultPercent: percent, serviceRates: reserve.serviceRates || {} });
      setState({ ok: "Saved." });
      router.refresh();
    } catch (error) {
      setState({ error: error.message });
    }
  };
  const fmt = useMoney();
  const due = new Date(`${reserve.period.due}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  return (
    <div className="card stack-sm" id="reserve-card">
      <div className="card-title">
        <div className="kicker"><Icon name="shield" size={14} /> Tax set-aside · {reserve.period.label}</div>
        <span className="pill">Due {due}</span>
      </div>
      <div className="grid-3">
        <div><div className="small muted">Income this period</div><b style={{ fontSize: "1.3rem" }}>{fmt(reserve.incomeCents)}</b><div className="hint">{fmt(reserve.onlineCents)} paid online</div></div>
        <div><div className="small muted">Keep aside for taxes</div><b style={{ fontSize: "1.3rem", color: "var(--gold-ink)" }}>{fmt(reserve.setAsideCents)}</b><div className="hint">Move it to a separate savings account</div></div>
        <div><div className="small muted">Pay the IRS by</div><b style={{ fontSize: "1.3rem" }}>{due}</b><div className="hint">Form 1040-ES estimated tax</div></div>
      </div>
      <p className="small" style={{ margin: 0 }}>
        Setting a little aside from every payment means no large bill at tax time. Pay the estimate at{" "}
        <a href="https://www.irs.gov/payments/direct-pay" target="_blank" rel="noopener noreferrer">IRS Direct Pay</a> or through EFTPS. Your preparer can fine-tune the rate to your situation.
      </p>
      <div className="row nowrap">
        <label className="small" htmlFor="reserve-percent" style={{ fontWeight: 600 }}>Default set-aside</label>
        <input id="reserve-percent" className="input num" type="number" min={0} max={60} step="0.5" style={{ width: 100 }} value={percent} onChange={(e) => setPercent(e.target.value)} />
        <span className="small">%</span>
        <button type="button" className="btn btn-ghost btn-sm" disabled={state.busy} onClick={save}>Save</button>
      </div>
      <span className="hint">Each service can have its own rate (set it when you add the service). Income you record by hand uses the default.</span>
      {state.error && <div className="alert alert-error"><Icon name="alert" size={16} />{state.error}</div>}
      {state.ok && <div className="alert alert-success"><Icon name="check" size={16} />{state.ok}</div>}
    </div>
  );
}

// Part of the price clients pay when they book online, so no-shows cost less.
export function DepositCard({ percent: saved, required: savedRequired = false, ready }) {
  const router = useRouter();
  const [percent, setPercent] = useState(String(saved || 0));
  const [required, setRequired] = useState(Boolean(savedRequired));
  const [state, setState] = useState({});
  const save = async (value, must = required) => {
    setState({ busy: true });
    try {
      const { depositPercent, depositRequired } = await post({ action: "deposit", percent: value, required: must });
      setPercent(String(depositPercent));
      setRequired(Boolean(depositRequired));
      setState({ ok: !depositPercent ? "No deposit: clients pay at your business." : depositRequired ? `Every online booking now pays ${depositPercent}% up front.` : `Clients can pay ${depositPercent}% up front, or choose to pay at the visit.` });
      router.refresh();
    } catch (error) {
      setState({ error: error.message });
    }
  };
  return (
    <div className="card stack-sm" id="deposit-card">
      <div className="card-title"><div className="kicker"><Icon name="card" size={14} /> Booking deposit</div><span className={`badge ${Number(percent) ? "s-ACCEPTED" : "s-REQUESTED"}`}>{Number(percent) ? `${percent}% to book` : "Off"}</span></div>
      <p className="small" style={{ margin: 0 }}>Ask clients to pay part of the price when they book online. The time is held while they pay, it counts toward the price, and fewer people miss their appointment.</p>
      {!ready && <div className="alert alert-info"><Icon name="info" size={16} />Add your bank first (above) to turn on deposits.</div>}
      <div className="row">
        {[0, 20, 30, 50, 100].map((p) => (
          <button key={p} type="button" className={`btn btn-sm ${Number(percent) === p ? "btn-primary" : "btn-ghost"}`} disabled={state.busy || (!ready && p > 0)} onClick={() => save(p)}>{p === 0 ? "No deposit" : p === 100 ? "Full price" : `${p}%`}</button>
        ))}
      </div>
      {Number(percent) > 0 && (
        <label className="row small" style={{ gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={required} disabled={state.busy} onChange={(e) => save(Number(percent), e.target.checked)} />
          <span>Make it required. Off (recommended): clients may choose to pay at the visit, so nobody is turned away.</span>
        </label>
      )}
      {state.error && <div className="alert alert-error"><Icon name="alert" size={16} />{state.error}</div>}
      {state.ok && <div className="alert alert-success"><Icon name="check" size={16} />{state.ok}</div>}
    </div>
  );
}
