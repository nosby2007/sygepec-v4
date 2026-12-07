"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";
import Sheet from "@/components/mobile/Sheet";
import SurveyForm, { platformNow } from "@/components/survey/SurveyForm";

// Mounted on the signed-in screens of both apps and the website portal. Once per visit
// it asks the server whether to show the survey (after a week of use, then every few
// months) or, in the store apps, to ask for a store rating. The two never happen on the
// same day: the stores don't allow asking for a rating right after asking for an opinion.
const CHECKED = "ib.surveyChecked";
const REVIEW_DELAY_MS = 20_000;
// Screens where the person is signed in (the others may be browsed signed out).
const SIGNED_IN = /^\/m\/business\/|^\/m\/client\/(bookings|taxes|profile)\b|^\/portal\b/;

export default function SurveyPrompt() {
  const path = usePathname();
  const [survey, setSurvey] = useState(null);

  useEffect(() => {
    if (!SIGNED_IN.test(path) || path.endsWith("/feedback") || window.sessionStorage.getItem(CHECKED)) return undefined;
    let timer;
    fetch(`/api/survey?platform=${platformNow()}`, { cache: "no-store" })
      .then((r) => {
        if (r.status !== 401) window.sessionStorage.setItem(CHECKED, "1");
        return r.ok ? r.json() : null;
      })
      .then((s) => {
        if (!s) return;
        if (s.ask) setSurvey(s);
        else if (s.storeReview) {
          const review = window.Capacitor?.Plugins?.InAppReview;
          if (!review) return;
          timer = setTimeout(() => {
            review.requestReview().catch(() => null);
            fetch("/api/survey", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reviewAsked" }) }).catch(() => null);
          }, REVIEW_DELAY_MS);
        }
      })
      .catch(() => null);
    return () => clearTimeout(timer);
  }, [path]);

  if (!survey) return null;
  const close = (answered) => {
    if (!answered) fetch("/api/survey", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "dismiss" }) }).catch(() => null);
    setSurvey(null);
  };
  const done = () => setTimeout(() => setSurvey(null), 2500);
  const title = "Quick question (1 minute)";

  if (path.startsWith("/m/")) {
    return <Sheet title={title} onClose={() => close(false)}><SurveyForm app={survey.app} variant="mobile" onDone={done} /></Sheet>;
  }
  return (
    <div role="dialog" aria-modal="true" aria-label={title} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(11,31,58,.45)", display: "grid", placeItems: "center", padding: 16 }}>
      <div className="card" style={{ width: "min(560px, 100%)", maxHeight: "90vh", overflow: "auto" }}>
        <div className="card-title">
          <h3 style={{ margin: 0 }}>{title}</h3>
          <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Close" onClick={() => close(false)}><Icon name="x" size={16} /></button>
        </div>
        <SurveyForm app={survey.app} variant="portal" onDone={done} />
      </div>
    </div>
  );
}
