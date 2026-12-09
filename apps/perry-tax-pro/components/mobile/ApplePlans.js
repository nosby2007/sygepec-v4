"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/Icon";
import { tap } from "@/components/mobile/native";

// InnovaBook plans with Apple In-App Purchase, in the iOS business app only (shown when
// IOS_IAP is on, lib/apple-iap.js). Prices come from the App Store, in the buyer's currency.
// After a purchase or restore the app sends only the transaction ID; the server reads the
// subscription back from Apple. Uses the shell's NativePurchases plugin
// (@capgo/native-purchases); an older app build without it asks for an update.
const store = () => (typeof window !== "undefined" && window.Capacitor?.Plugins?.NativePurchases) || null;

async function claim(transactionId) {
  const res = await fetch("/api/iap/apple", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transactionId }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "The purchase could not be checked. Please try again.");
  return data;
}

export default function ApplePlans({ plans, token, current }) {
  const router = useRouter();
  const [prices, setPrices] = useState(null);
  const [state, setState] = useState({ ready: false });

  useEffect(() => {
    const s = store();
    if (!s) return setState({ ready: true, missing: true });
    s.getProducts({ productIdentifiers: plans.map((p) => p.productId), productType: "subs" })
      .then(({ products }) => {
        setPrices(Object.fromEntries((products || []).map((p) => [p.identifier, p.priceString])));
        setState({ ready: true });
      })
      .catch(() => setState({ ready: true, error: "The App Store could not be reached. Please try again later." }));
  }, [plans]);

  const buy = async (plan) => {
    tap();
    setState((s) => ({ ...s, busy: plan.key, error: null, ok: null }));
    try {
      const tx = await store().purchaseProduct({ productIdentifier: plan.productId, productType: "subs", appAccountToken: token, quantity: 1 });
      if (!tx?.transactionId) throw new Error("The purchase was not completed.");
      await claim(tx.transactionId);
      setState((s) => ({ ...s, busy: null, ok: `You are on ${plan.name}.` }));
      router.refresh();
    } catch (error) {
      const cancelled = /cancel/i.test(String(error?.message || error?.code || ""));
      setState((s) => ({ ...s, busy: null, error: cancelled ? null : error?.message || "The purchase could not be completed." }));
    }
  };

  const restore = async () => {
    tap();
    setState((s) => ({ ...s, busy: "restore", error: null, ok: null }));
    try {
      await store().restorePurchases();
      const { purchases } = await store().getPurchases({ productType: "subs", appAccountToken: token });
      const mine = (purchases || []).filter((p) => plans.some((plan) => plan.productId === p.productIdentifier));
      if (!mine.length) throw new Error("No InnovaBook plan was found on this Apple Account.");
      await claim(mine[0].transactionId);
      setState((s) => ({ ...s, busy: null, ok: "Your plan was restored." }));
      router.refresh();
    } catch (error) {
      setState((s) => ({ ...s, busy: null, error: error?.message || "Nothing could be restored." }));
    }
  };

  if (state.missing) return <div className="m-alert info">Update InnovaBook Business from the App Store to subscribe in the app.</div>;

  return (
    <>
      <div className="m-section"><h2>{current ? "Change your plan" : "Choose a plan"}</h2></div>
      {plans.map((p) => {
        const mine = current === p.key;
        const price = prices?.[p.productId];
        return (
          <div key={p.key} className={`m-card${mine ? " m-plan-mine" : ""}`}>
            <div className="m-card-row" style={{ alignItems: "baseline" }}>
              <h3>{p.name}</h3>
              {price && <span><b style={{ fontSize: 22 }}>{price}</b><span className="m-sub" style={{ margin: 0 }}> / mo</span></span>}
            </div>
            <ul className="m-ticks">{p.highlights.map((h) => <li key={h}><Icon name="check" size={16} /> {h}</li>)}</ul>
            {mine
              ? <span className="m-pill ok"><i />Your plan</span>
              : <button type="button" className={`m-btn${current ? " ghost" : ""}`} disabled={!state.ready || !price || Boolean(state.busy)} onClick={() => buy(p)}>
                  {state.busy === p.key ? "Opening…" : current ? `Switch to ${p.name}` : `Subscribe to ${p.name}`}
                </button>}
          </div>
        );
      })}
      {state.error && <div className="m-alert">{state.error}</div>}
      {state.ok && <div className="m-alert ok">{state.ok}</div>}
      <button type="button" className="m-btn ghost m-gap" disabled={Boolean(state.busy)} onClick={restore}>{state.busy === "restore" ? "Restoring…" : "Restore purchases"}</button>
      <p className="m-sub">
        Payment is charged to your Apple Account. Plans renew monthly unless cancelled at least 24 hours before the end of the period;
        manage or cancel them in your Apple Account settings. <Link href="/terms">Terms of Use</Link> · <Link href="/privacy">Privacy Policy</Link>
      </p>
    </>
  );
}
