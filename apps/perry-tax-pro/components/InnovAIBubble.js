"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";
import "./innovai-bubble.css";

// InnovAI in a chat bubble, bottom right, on every screen: support answers, finding open
// times, writing help for owners, and a live chat with our support team. The live chat is
// a support ticket (Admin › Support); its replies show here.
const HIDE = /^\/(admin|login|m\/login|m\/business\/innovai|m\/client\/innovai)(\/|$)/;
const TICKET_KEY = "iai.ticket";
const CHAT_KEY = "iai.chat";
const money = (c) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format((c || 0) / 100);
const newKey = () => (crypto.randomUUID?.() || `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9]/g, "").slice(0, 40);

async function call(url, { method = "POST", body } = {}) {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || "Something went wrong. Please try again."); e.status = res.status; throw e; }
  return data;
}

export default function InnovAIBubble() {
  const path = usePathname() || "";
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needSignIn, setNeedSignIn] = useState(false);
  const [ticket, setTicket] = useState(null); // { id, messages, open, status }
  const [unread, setUnread] = useState(false);
  const [copied, setCopied] = useState("");
  const seen = useRef(0);
  const end = useRef(null);
  const input = useRef(null);
  const app = path.startsWith("/m/");

  // Restore the chat and any live conversation after a page change or reload.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(CHAT_KEY) || "[]");
      if (Array.isArray(saved)) setTurns(saved.slice(-30));
      const id = localStorage.getItem(TICKET_KEY);
      if (id) setTicket({ id, messages: [], open: true });
    } catch { /* storage off */ }
  }, []);
  useEffect(() => { try { sessionStorage.setItem(CHAT_KEY, JSON.stringify(turns.slice(-30))); } catch { /* storage off */ } }, [turns]);

  // Live chat: read the conversation every few seconds while open, slower while closed.
  const refresh = useCallback(async () => {
    if (!ticket?.id) return;
    try {
      const t = await call(`/api/support/my/tickets/${ticket.id}`, { method: "GET" });
      const fromTeam = t.messages.filter((m) => !m.fromCustomer).length;
      if (fromTeam > seen.current && !open) setUnread(true);
      if (open) seen.current = fromTeam;
      setTicket({ id: ticket.id, messages: t.messages, open: t.ticket.open, status: t.ticket.status });
    } catch (e) {
      if (e.status === 404 || e.status === 401) { localStorage.removeItem(TICKET_KEY); setTicket(null); }
    }
  }, [ticket?.id, open]);
  useEffect(() => {
    if (!ticket?.id) return undefined;
    refresh();
    const timer = setInterval(refresh, open ? 5000 : 30000);
    return () => clearInterval(timer);
  }, [ticket?.id, open, refresh]);

  useEffect(() => { if (open) { setUnread(false); setTimeout(() => input.current?.focus(), 50); } }, [open]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [turns, ticket?.messages?.length, busy, open]);

  if (HIDE.test(path)) return null;

  const history = () => turns.map((t) => ({ role: t.role, text: t.role === "assistant" ? [t.reply, ...(t.drafts || [])].filter(Boolean).join("\n\n") : t.text }));

  const ask = async (raw) => {
    const message = String(raw || "").trim();
    if (!message || busy) return;
    setText("");
    setError("");
    if (ticket?.id && ticket.open !== false) {
      setBusy(true);
      try {
        await call(`/api/support/my/tickets/${ticket.id}/messages`, { body: { body: message, idempotencyKey: newKey() } });
        await refresh();
      } catch (e) { setError(e.message); setText(message); }
      setBusy(false);
      return;
    }
    const before = history();
    setTurns((all) => [...all, { role: "user", text: message }]);
    setBusy(true);
    try {
      const a = await call("/api/innovai", { body: { mode: "assistant", message, history: before } });
      setTurns((all) => [...all, { role: "assistant", reply: a.reply, drafts: a.drafts || [], results: a.results || [], human: a.action === "human", category: a.category }]);
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  const human = async (category = "") => {
    setError("");
    setBusy(true);
    try {
      const { ticketId } = await call("/api/innovai", { body: { mode: "handoff", history: history(), category, key: newKey(), page: path } });
      localStorage.setItem(TICKET_KEY, ticketId);
      seen.current = 0;
      setTicket({ id: ticketId, messages: [], open: true });
      setNeedSignIn(false);
    } catch (e) {
      if (e.status === 401) setNeedSignIn(true); else setError(e.message);
    }
    setBusy(false);
  };

  const backToAi = () => { localStorage.removeItem(TICKET_KEY); setTicket(null); };
  const copy = (d, id) => navigator.clipboard?.writeText(d).then(() => { setCopied(id); setTimeout(() => setCopied(""), 1500); }, () => {});
  const live = Boolean(ticket?.id);
  const agent = ticket?.messages?.filter((m) => !m.fromCustomer).at(-1)?.authorName;
  const signIn = `${app ? "/m/login" : "/login"}?next=${encodeURIComponent(path)}`;

  return (
    <div className={`iai ${app ? "iai-app" : ""}`}>
      {open && (
        <section className="iai-panel" role="dialog" aria-label="InnovAI chat">
          <header className="iai-head">
            <span className="iai-avatar"><Icon name={live ? "users" : "sparkle"} size={20} /></span>
            <div className="iai-title"><b>{live ? (agent ? `${agent}, InnovaCare support` : "InnovaCare support") : "InnovAI"}</b><span>{live ? (ticket.open === false ? "This chat is closed" : agent ? "Online" : "A team member will reply here shortly") : "Assistant · Help · Bookings"}</span></div>
            {live
              ? <button type="button" className="iai-icon" onClick={backToAi} title="Back to InnovAI" aria-label="Back to InnovAI"><Icon name="sparkle" size={18} /></button>
              : <button type="button" className="iai-icon" onClick={() => human()} disabled={busy} title="Talk to a person" aria-label="Talk to a person"><Icon name="users" size={18} /></button>}
            <button type="button" className="iai-icon" onClick={() => setOpen(false)} aria-label="Close chat"><Icon name="x" size={18} /></button>
          </header>

          <div className="iai-log" aria-live="polite">
            {!live && turns.length === 0 && (
              <div className="iai-hello">
                <p><b>Hi, I&apos;m InnovAI.</b> Ask me how anything works, find an open time, or get help writing. I can also bring in a person from our team.</p>
                <div className="iai-chips">
                  {["How do I change a booking?", "Braids this Saturday morning", "Talk to a person"].map((s) => (
                    <button key={s} type="button" onClick={() => (s === "Talk to a person" ? human() : ask(s))}>{s}</button>
                  ))}
                </div>
              </div>
            )}
            {!live && turns.map((t, i) => t.role === "user" ? <div key={i} className="iai-msg me">{t.text}</div> : (
              <div key={i} className="iai-msg bot">
                {t.reply && <p>{t.reply}</p>}
                {(t.drafts || []).map((d, j) => (
                  <div key={j} className="iai-draft"><p>{d}</p><button type="button" onClick={() => copy(d, `${i}-${j}`)}><Icon name="copy" size={14} /> {copied === `${i}-${j}` ? "Copied" : "Copy"}</button></div>
                ))}
                {(t.results || []).map((r) => (
                  <a key={r.slug} className="iai-place" href={`${app ? "/m/client/book" : "/business"}/${r.slug}${app ? `?service=${r.service.id}` : "/book"}`}>
                    <b>{r.name}</b>
                    <span>{r.service.name} · {money(r.service.priceCents)}{r.city ? ` · ${r.city}` : ""}</span>
                    {r.slots.length > 0 && <span className="iai-times">{r.slots.slice(0, 3).map((s) => <i key={s.start}>{s.label}</i>)}</span>}
                  </a>
                ))}
                {t.human && <button type="button" className="iai-human" onClick={() => human(t.category)} disabled={busy}><Icon name="users" size={16} /> Talk to a person</button>}
              </div>
            ))}
            {live && (
              <>
                <div className="iai-note">You&apos;re chatting with our support team. We also email you when they reply.</div>
                {ticket.messages.map((m) => <div key={m.id} className={`iai-msg ${m.fromCustomer ? "me" : "bot"}`}>{!m.fromCustomer && <small>{m.authorName}</small>}<p>{m.body}</p></div>)}
                {ticket.open === false && <button type="button" className="iai-human" onClick={backToAi}><Icon name="sparkle" size={16} /> Back to InnovAI</button>}
              </>
            )}
            {needSignIn && <div className="iai-note">To chat with a person, please <a href={signIn}>sign in</a> first so we can reply to you safely.</div>}
            {busy && <div className="iai-msg bot iai-typing" aria-label="Typing"><i /><i /><i /></div>}
            {error && <div className="iai-error">{error}</div>}
            <div ref={end} />
          </div>

          <form className="iai-input" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
            <input ref={input} value={text} maxLength={600} onChange={(e) => setText(e.target.value)} placeholder={live ? "Write to our team…" : "Ask InnovAI…"} aria-label="Message" disabled={live && ticket.open === false} />
            <button type="submit" disabled={!text.trim() || busy} aria-label="Send"><Icon name="send" size={18} /></button>
          </form>
          {!live && <p className="iai-foot">InnovAI can make mistakes. Never share passwords or card numbers in chat.</p>}
        </section>
      )}
      <button type="button" className="iai-fab" onClick={() => setOpen((o) => !o)} aria-label={open ? "Close InnovAI" : "Open InnovAI chat"} aria-expanded={open}>
        <Icon name={open ? "x" : live ? "chat" : "sparkle"} size={26} />
        {unread && !open && <span className="iai-dot" aria-label="New reply" />}
      </button>
    </div>
  );
}
