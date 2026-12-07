"use client";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import SurveyForm, { platformNow } from "@/components/survey/SurveyForm";

// "Give feedback" page body: the survey at any time, plus a "Rate us" link to the store
// page once the apps are published (the person opens it, so stores allow it anytime).
export default function FeedbackPanel({ app, variant = "mobile" }) {
  const [rateUrl, setRateUrl] = useState(null);
  useEffect(() => {
    if (platformNow() === "web") return;
    fetch(`/api/survey?platform=${platformNow()}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((s) => setRateUrl(s?.rateUrl || null)).catch(() => null);
  }, []);
  const store = platformNow() === "ios" ? "the App Store" : "Google Play";
  return (
    <div style={{ display: "grid", gap: 18 }}>
      <SurveyForm app={app} variant={variant} trigger="settings" />
      {rateUrl && (
        <a className={variant === "mobile" ? "m-btn ghost" : "btn btn-ghost"} href={rateUrl} target="_blank" rel="noreferrer">
          <Icon name="star" size={18} /> Rate us on {store}
        </a>
      )}
    </div>
  );
}
