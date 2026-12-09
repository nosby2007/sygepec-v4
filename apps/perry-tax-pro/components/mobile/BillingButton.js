"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { tap } from "@/components/mobile/native";

// A Subscription & billing action (POST /api/payments). Stripe pages open in place;
// other actions refresh the screen with a short confirmation.
export default function BillingButton({ body, label, icon, className = "m-btn", confirm, ok, busyLabel = "Opening…" }) {
  const router = useRouter();
  const [state, setState] = useState({});
  const run = async () => {
    if (confirm && !window.confirm(confirm)) return;
    tap();
    setState({ busy: true });
    const res = await fetch("/api/payments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ error: data.error || "Something went wrong. Please try again." });
    if (data.url) return window.location.assign(data.url);
    setState({ ok: ok || "Done." });
    router.refresh();
  };
  return (
    <>
      <button type="button" className={className} disabled={state.busy && !state.ok && !state.error} onClick={run}>
        {icon && <Icon name={icon} size={18} />} {state.busy && !state.ok && !state.error ? busyLabel : label}
      </button>
      {state.error && <div className="m-alert">{state.error}</div>}
      {state.ok && <div className="m-alert ok">{state.ok}</div>}
    </>
  );
}
