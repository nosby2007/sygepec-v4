"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { CLAIM_ROLES } from "@/lib/directory-shared";

export default function ClaimForm({ slug, name, smsTo, initial }) {
  const router = useRouter();
  const [f, setF] = useState({ method: smsTo ? "SMS" : "REVIEW", role: initial?.role || "Owner", evidence: "", note: "" });
  const [step, setStep] = useState(initial?.status === "CODE_SENT" ? "code" : initial?.status === "PENDING" ? "pending" : "form");
  const [sentTo, setSentTo] = useState(initial?.sentTo || smsTo);
  const [code, setCode] = useState("");
  const [state, setState] = useState(initial?.status === "REJECTED" ? { error: `Your last claim was not approved${initial.decisionNote ? `: ${initial.decisionNote}` : "."} You can try again.` } : {});
  const set = (key) => (e) => setF({ ...f, [key]: e.target.value });

  const post = async (url, payload) => {
    setState({ busy: true });
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { setState({ error: body.error || "That didn't work. Please try again." }); return null; }
    setState({});
    return body;
  };

  const start = async (e) => {
    e.preventDefault();
    const body = await post("/api/directory/claims", { slug, ...f });
    if (!body) return;
    if (body.status === "CODE_SENT") { setSentTo(body.sentTo); setStep("code"); } else setStep("pending");
  };

  const verify = async (e) => {
    e.preventDefault();
    const body = await post("/api/directory/claims/verify", { slug, code });
    if (body) router.refresh();
  };

  if (step === "pending") {
    return (
      <div className="card stack-sm" id="claim-pending">
        <span className="pill info" style={{ alignSelf: "flex-start" }}><Icon name="clock" size={12} /> Waiting for review</span>
        <p className="small" style={{ margin: 0 }}>Thanks. We check your claim of {name}, usually within one business day, and email you the answer. Nothing else to do for now.</p>
        <button type="button" className="btn btn-ghost" style={{ alignSelf: "flex-start" }} onClick={() => setStep("form")}>Change my answers</button>
      </div>
    );
  }

  if (step === "code") {
    return (
      <form onSubmit={verify} className="card stack-sm" id="claim-code">
        <h2 style={{ margin: 0, fontSize: "1.15rem" }}>Enter the code</h2>
        <p className="small" style={{ margin: 0 }}>We texted a 6-digit code to the business phone ending {String(sentTo || "").replace(/\D/g, "")}. It expires in 15 minutes.</p>
        <input className="input dir-code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-label="6-digit code" />
        {state.error && <div className="alert alert-error"><Icon name="alert" size={16} />{state.error}</div>}
        <div className="row">
          <button className="btn btn-primary" disabled={Boolean(state.busy)}><Icon name="check" size={16} /> Verify</button>
          <button type="button" className="btn btn-ghost" onClick={() => { setStep("form"); setState({}); }}>Send a new code or use proof instead</button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={start} className="card stack" id="claim-form">
      <div className="field">
        <label htmlFor="claim-role">Your role at {name}</label>
        <select id="claim-role" className="input select" value={f.role} onChange={set("role")}>
          {CLAIM_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <fieldset className="stack-sm" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="small" style={{ fontWeight: 700, marginBottom: 6 }}>How do you want to verify?</legend>
        <label className={`card stack-sm ${smsTo ? "clickable" : ""}`} style={{ opacity: smsTo ? 1 : 0.6 }}>
          <span className="row nowrap"><input type="radio" name="method" value="SMS" checked={f.method === "SMS"} disabled={!smsTo} onChange={set("method")} /> <b>Text a code to the business phone</b><span className="pill info">Instant</span></span>
          <span className="small muted">{smsTo ? `We send a code to the number on the listing (ending ${smsTo.replace(/\D/g, "")}). Enter it here and the listing is yours right away.` : "Not available for this listing (no mobile-capable phone on file)."}</span>
        </label>
        <label className="card stack-sm clickable">
          <span className="row nowrap"><input type="radio" name="method" value="REVIEW" checked={f.method === "REVIEW"} onChange={set("method")} /> <b>Send proof for review</b></span>
          <span className="small muted">Give your Georgia business registration (Secretary of State control number) or license number. We check it against public records, usually within one business day.</span>
        </label>
      </fieldset>
      {f.method === "REVIEW" && (
        <div className="form-grid">
          <div className="field full"><label htmlFor="claim-evidence">Registration or license number</label><input id="claim-evidence" className="input" maxLength={120} value={f.evidence} onChange={set("evidence")} placeholder="e.g. GA SOS control number 21012345" /></div>
          <div className="field full"><label htmlFor="claim-note">Anything that helps us confirm (optional)</label><textarea id="claim-note" className="textarea" rows={3} maxLength={600} value={f.note} onChange={set("note")} placeholder="e.g. I'm the owner listed on the state registration; call me at the shop after 2 PM." /></div>
        </div>
      )}
      {state.error && <div className="alert alert-error"><Icon name="alert" size={16} />{state.error}</div>}
      <label className="row nowrap small"><input type="checkbox" required /> I am the owner of {name}, or the owner authorized me to manage this listing.</label>
      <button id="claim-submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }} disabled={Boolean(state.busy)}><Icon name="shield" size={16} /> {f.method === "SMS" ? "Text me the code" : "Send for review"}</button>
    </form>
  );
}