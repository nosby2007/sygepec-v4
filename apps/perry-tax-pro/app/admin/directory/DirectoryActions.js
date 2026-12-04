"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";

async function send(url, method, payload) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: payload ? JSON.stringify(payload) : undefined });
  const body = await res.json().catch(() => ({}));
  return res.ok ? { body } : { error: body.error || "That didn't work. Please try again." };
}

export function ReleaseButton({ slug, name }) {
  const router = useRouter();
  const [state, setState] = useState({});
  const release = async () => {
    if (!window.confirm(`Release the claim on "${name}"? The listing becomes unclaimed again and is no longer linked to the owner's workspace.`)) return;
    setState({ busy: true });
    const r = await send(`/api/admin/directory/${slug}/release`, "POST");
    setState(r.error ? { error: r.error } : {});
    if (!r.error) router.refresh();
  };
  return (
    <span className="stack-sm">
      <button type="button" className="btn btn-ghost" onClick={release} disabled={Boolean(state.busy)}><Icon name="x" size={16} /> Release claim</button>
      {state.error && <span className="hint" style={{ color: "var(--danger, #b42318)" }}>{state.error}</span>}
    </span>
  );
}

export function ClaimDecision({ id }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [state, setState] = useState({});
  const decide = async (decision) => {
    if (decision === "approve" && !window.confirm("Approve this claim? The listing is linked to this person's workspace and marked verified.")) return;
    setState({ busy: true });
    const r = await send(`/api/admin/directory/claims/${id}`, "POST", { decision, note });
    setState(r.error ? { error: r.error } : {});
    if (!r.error) router.refresh();
  };
  return (
    <div className="stack-sm" style={{ minWidth: 240 }}>
      <input className="input" maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note to the claimant (needed to reject)" aria-label="Decision note" />
      <div className="row nowrap">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => decide("approve")} disabled={Boolean(state.busy)}><Icon name="check" size={14} /> Approve</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => decide("reject")} disabled={Boolean(state.busy)}><Icon name="x" size={14} /> Reject</button>
      </div>
      {state.error && <span className="hint" style={{ color: "var(--danger, #b42318)" }}>{state.error}</span>}
    </div>
  );
}

export function PromotionControls({ entryKey, initial }) {
  const router = useRouter();
  const [f, setF] = useState({ featured: initial?.featured === true, featuredUntil: String(initial?.featuredUntil || "").slice(0, 10), verified: initial?.verified === true });
  const [state, setState] = useState({});
  const save = async () => {
    setState({ busy: true });
    const r = await send(`/api/admin/directory/promotions/${entryKey}`, "PUT", f);
    setState(r.error ? { error: r.error } : { saved: true });
    if (!r.error) router.refresh();
  };
  return (
    <div className="row nowrap small" style={{ gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
      <label className="row nowrap"><input type="checkbox" checked={f.featured} onChange={(e) => setF({ ...f, featured: e.target.checked })} /> Featured</label>
      <input type="date" className="input" style={{ width: 150, padding: "4px 8px" }} value={f.featuredUntil} onChange={(e) => setF({ ...f, featuredUntil: e.target.value })} aria-label="Featured until" title="Featured until (empty = no end)" disabled={!f.featured} />
      <label className="row nowrap"><input type="checkbox" checked={f.verified} onChange={(e) => setF({ ...f, verified: e.target.checked })} /> Verified</label>
      <button type="button" className="btn btn-ghost btn-sm" onClick={save} disabled={Boolean(state.busy)}>{state.saved ? <><Icon name="check" size={13} /> Saved</> : "Save"}</button>
      {state.error && <span className="hint" style={{ color: "var(--danger, #b42318)" }}>{state.error}</span>}
    </div>
  );
}