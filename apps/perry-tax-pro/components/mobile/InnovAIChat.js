"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { api, tap } from "@/components/mobile/native";

// The owner's chat with InnovAI. Nothing is saved: the conversation lives on this screen.
// starters: suggested questions; ask: a question to send right away (from a tip).
export default function InnovAIChat({ starters = [], ask = "" }) {
  const [turns, setTurns] = useState([]);
  const [text, setText] = useState("");
  const [state, setState] = useState({});
  const [copied, setCopied] = useState("");
  const end = useRef(null);
  const sentAsk = useRef(false);

  const send = async (raw) => {
    const message = String(raw || "").trim();
    if (!message || state.busy) return;
    tap();
    const history = turns.map((t) => ({ role: t.role, text: t.role === "assistant" ? [t.reply, ...(t.drafts || [])].join("\n\n") : t.text }));
    setTurns((all) => [...all, { role: "user", text: message }]);
    setText("");
    setState({ busy: true });
    try {
      const a = await api("/api/innovai", { body: { mode: "coach", message, history } });
      setTurns((all) => [...all, { role: "assistant", reply: a.reply, drafts: a.drafts || [] }]);
      setState({});
    } catch (e) {
      setState({ error: e.message });
    }
  };

  useEffect(() => {
    if (ask && !sentAsk.current) { sentAsk.current = true; send(ask); }
  });
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [turns, state.busy]);

  const copy = (d, i) => navigator.clipboard?.writeText(d).then(() => { setCopied(i); setTimeout(() => setCopied(""), 1500); }, () => {});

  return (
    <div className="m-ai">
      {turns.length === 0 && (
        <div className="m-ai-starters">
          {starters.map((s) => <button key={s} type="button" className="m-chip" onClick={() => send(s)}>{s}</button>)}
        </div>
      )}
      <div className="m-ai-log" aria-live="polite">
        {turns.map((t, i) => t.role === "user" ? (
          <div key={i} className="m-ai-msg me">{t.text}</div>
        ) : (
          <div key={i} className="m-ai-msg bot">
            {t.reply && <p>{t.reply}</p>}
            {t.drafts.map((d, j) => (
              <div key={j} className="m-ai-draft">
                <p>{d}</p>
                <button type="button" className="m-btn small ghost" onClick={() => copy(d, `${i}-${j}`)}><Icon name="copy" size={16} /> {copied === `${i}-${j}` ? "Copied" : "Copy"}</button>
              </div>
            ))}
          </div>
        ))}
        {state.busy && <div className="m-ai-msg bot m-ai-typing" aria-label="InnovAI is thinking"><i /><i /><i /></div>}
        {state.error && <div className="m-alert">{state.error}</div>}
        <div ref={end} />
      </div>
      <form className="m-ai-input" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input className="m-input" value={text} maxLength={600} onChange={(e) => setText(e.target.value)} placeholder="Ask InnovAI anything about your business" aria-label="Message InnovAI" />
        <button type="submit" className="m-btn teal" disabled={!text.trim() || state.busy} aria-label="Send"><Icon name="send" size={20} /></button>
      </form>
      <p className="m-sub" style={{ fontSize: 12, marginTop: 8 }}>InnovAI can make mistakes. Check drafts before you send them. Conversations aren&apos;t saved.</p>
    </div>
  );
}
