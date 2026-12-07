"use client";
import { useState } from "react";
import Icon from "@/components/Icon";
import { SURVEY, commentPrompt } from "@/lib/survey-shared";

// The InnovaBook survey: recommend 0–10, ease 1–5, what they use, a comment.
// variant "mobile" (app screens) or "portal" (website) only changes the styling.
const STYLES = {
  mobile: { btn: "m-btn", ghost: "m-btn small ghost", input: "m-input", error: "m-alert", ok: "m-alert ok", hint: "m-sub" },
  portal: { btn: "btn btn-primary", ghost: "btn btn-ghost btn-sm", input: "textarea", error: "alert alert-error", ok: "alert alert-success", hint: "hint" },
};
const pill = (on) => ({
  minWidth: 0, padding: "10px 0", borderRadius: 10, font: "600 15px var(--font-body, inherit)", cursor: "pointer",
  border: `1px solid ${on ? "var(--blue, #1e63d6)" : "var(--line, #d9dee7)"}`,
  background: on ? "var(--blue, #1e63d6)" : "var(--surface, #fff)", color: on ? "#fff" : "var(--text, #0b1f3a)",
});
const EASE = ["Very hard", "Hard", "OK", "Easy", "Very easy"];

export const platformNow = () => (typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.() ? window.Capacitor.getPlatform() : "web");

export default function SurveyForm({ app, variant = "mobile", trigger = "prompt", onDone }) {
  const s = STYLES[variant];
  const q = SURVEY[app] || SURVEY.client;
  const [a, setA] = useState({ score: null, ease: null, uses: [], comment: "" });
  const [state, setState] = useState({});
  const toggle = (u) => setA({ ...a, uses: a.uses.includes(u) ? a.uses.filter((x) => x !== u) : [...a.uses, u] });

  const send = async () => {
    setState({ busy: true });
    try {
      const appVersion = await window.Capacitor?.Plugins?.App?.getInfo?.().then((i) => i.version).catch(() => null);
      const res = await fetch("/api/survey", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "answer", ...a, platform: platformNow(), appVersion, trigger }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Your answer could not be saved.");
      setState({ sent: true });
      onDone?.(a);
    } catch (err) {
      setState({ error: err.message });
    }
  };

  if (state.sent) {
    return <div className={s.ok}><Icon name="check" size={16} /> Thank you! Every answer is read by our team and helps decide what we build next.</div>;
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div>
        <b>How likely are you to recommend {q.name} to a friend?</b>
        <div role="radiogroup" aria-label="Score from 0 to 10" style={{ display: "grid", gridTemplateColumns: "repeat(11, 1fr)", gap: 4, marginTop: 8 }}>
          {Array.from({ length: 11 }, (_, n) => (
            <button key={n} type="button" role="radio" aria-checked={a.score === n} style={pill(a.score === n)} onClick={() => setA({ ...a, score: n })}>{n}</button>
          ))}
        </div>
        <div className={s.hint} style={{ display: "flex", justifyContent: "space-between", margin: "4px 0 0", fontSize: 13 }}><span>Not likely</span><span>Very likely</span></div>
      </div>

      {a.score !== null && (
        <>
          <div>
            <b>How easy is the app to use?</b>
            <div role="radiogroup" aria-label="Ease of use" style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 4, marginTop: 8 }}>
              {EASE.map((label, i) => (
                <button key={label} type="button" role="radio" aria-checked={a.ease === i + 1} style={{ ...pill(a.ease === i + 1), fontSize: 12, padding: "10px 2px" }} onClick={() => setA({ ...a, ease: i + 1 })}>{label}</button>
              ))}
            </div>
          </div>
          <div>
            <b>What do you use most?</b>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              {q.uses.map((u) => (
                <button key={u} type="button" aria-pressed={a.uses.includes(u)} style={{ ...pill(a.uses.includes(u)), padding: "8px 12px", fontSize: 14 }} onClick={() => toggle(u)}>{u}</button>
              ))}
            </div>
          </div>
          <label style={{ display: "grid", gap: 6 }}>
            <b>{commentPrompt(a.score)}</b>
            <textarea className={s.input} rows={3} maxLength={1000} value={a.comment} onChange={(e) => setA({ ...a, comment: e.target.value })} placeholder="Optional" />
          </label>
        </>
      )}

      {state.error && <div className={s.error}>{state.error}</div>}
      <button type="button" className={s.btn} disabled={a.score === null || state.busy} onClick={send}>{state.busy ? "Sending…" : "Send"}</button>
    </div>
  );
}
