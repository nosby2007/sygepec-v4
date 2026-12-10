"use client";
import { useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { api, tap } from "@/components/mobile/native";
import { dollars, initials } from "@/components/mobile/format";
import { mediaUrl } from "@/lib/business-display";

const EXAMPLES = ["Knotless braids Saturday morning", "Men's haircut tomorrow after 5", "Gel manicure under $50 this week"];

// The client concierge: say what you want, see places with open times, tap to book.
export default function Concierge({ initial = "" }) {
  const [text, setText] = useState(initial);
  const [state, setState] = useState({});

  const ask = async (raw) => {
    const message = String(raw || "").trim();
    if (message.length < 2 || state.busy) return;
    tap();
    setText(message);
    setState({ busy: true });
    try {
      setState({ answer: await api("/api/innovai", { body: { mode: "concierge", message } }) });
    } catch (e) {
      setState({ error: e.message });
    }
  };

  const a = state.answer;
  return (
    <div className="m-ai">
      <form className="m-ai-input" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input className="m-input" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="What, when, where, budget…" aria-label="What are you looking for?" />
        <button type="submit" className="m-btn teal" disabled={text.trim().length < 2 || state.busy} aria-label="Find"><Icon name={state.busy ? "clock" : "sparkle"} size={20} /></button>
      </form>
      {!a && !state.busy && (
        <div className="m-ai-starters">{EXAMPLES.map((x) => <button key={x} type="button" className="m-chip" onClick={() => ask(x)}>{x}</button>)}</div>
      )}
      {state.busy && <div className="m-ai-msg bot m-ai-typing" aria-label="InnovAI is looking"><i /><i /><i /></div>}
      {state.error && <div className="m-alert">{state.error}</div>}
      {a && (
        <>
          <div className="m-ai-msg bot"><p>{a.reply}</p></div>
          {a.results.map((r) => (
            <div key={r.slug} className="m-card">
              <div className="m-card-row" style={{ alignItems: "center" }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center", minWidth: 0 }}>
                  <div className="m-avatar">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {r.logoPath ? <img src={mediaUrl(r.logoPath)} alt="" /> : initials(r.name)}
                  </div>
                  <div style={{ minWidth: 0 }}><h3 style={{ margin: 0 }}>{r.name}</h3><p style={{ margin: 0 }}>{r.service.name} · {dollars(r.service.priceCents, r.service.currency)} · {r.service.minutes} min{r.city ? ` · ${r.city}` : ""}</p></div>
                </div>
              </div>
              {r.slots.length > 0 ? (
                <div className="m-chips m-gap">
                  {r.slots.map((s) => <Link key={s.start} className="m-chip" href={`/m/client/book/${r.slug}?service=${r.service.id}`}>{s.label}</Link>)}
                </div>
              ) : <p className="m-sub" style={{ margin: "8px 0 0" }}>No open time that matches. See other days on the booking page.</p>}
              <Link className="m-btn ghost m-gap" href={`/m/client/book/${r.slug}?service=${r.service.id}`}>Book with {r.name}</Link>
            </div>
          ))}
        </>
      )}
      <p className="m-sub" style={{ fontSize: 12, marginTop: 8 }}>InnovAI finds businesses on InnovaBook. Prices and times come from each business; you confirm everything before booking.</p>
    </div>
  );
}
