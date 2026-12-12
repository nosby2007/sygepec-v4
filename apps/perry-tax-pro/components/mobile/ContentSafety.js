"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import BaseSheet from "@/components/mobile/Sheet";

// The buttons sit in the business cover, whose entrance animation (a transform) would trap
// a position:fixed sheet inside it, and whose ".m-cover-tools > *" button styles would
// apply to it: render the sheet at the end of .m-app instead (it holds the --m-* variables
// the sheet and buttons need; <body> does not).
const Sheet = (props) => createPortal(<BaseSheet {...props} />, document.querySelector(".m-app") || document.body);
import { api, tap } from "@/components/mobile/native";
import { BLOCK_COOKIE, HIDE_COOKIE, REPORT_REASONS, toggleId } from "@/lib/content-safety";

// Report / block for business pages and reviews (App Store guideline 1.2).
// Blocking stays on this device (cookie, a year); reports go to our team.

function readCookie(name) {
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : "";
}
function setList(name, id, on) {
  document.cookie = `${name}=${encodeURIComponent(toggleId(readCookie(name), id, on))}; path=/; max-age=31536000; samesite=lax; secure`;
}

function ReportForm({ businessId, slug, reviewId, signedIn, onDone }) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const pathname = usePathname();
  if (!signedIn) {
    return (
      <div>
        <p className="m-sub">Sign in so our team can follow up on your report.</p>
        <button type="button" className="m-btn" onClick={() => router.push(`/m/login?next=${encodeURIComponent(pathname)}`)}>Sign in to report</button>
      </div>
    );
  }
  const send = async (e) => {
    e.preventDefault();
    if (!reason) return setError("Choose a reason.");
    setBusy(true);
    setError("");
    try {
      await api("/api/client/report", { body: { businessId, slug, reviewId, reason, details } });
      tap();
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={send}>
      <div className="m-report-reasons" role="radiogroup" aria-label="Reason">
        {REPORT_REASONS.map(([key, label]) => (
          <label key={key} className={reason === key ? "on" : undefined}>
            <input type="radio" name="reason" value={key} checked={reason === key} onChange={() => setReason(key)} />
            {label}
          </label>
        ))}
      </div>
      <label className="m-field">
        <span>What happened? (optional)</span>
        <textarea rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
      </label>
      {error && <div className="m-alert" role="alert">{error}</div>}
      <button type="submit" className="m-btn" disabled={busy}>{busy ? "Sending…" : "Send report"}</button>
      <p className="m-sub m-gap">Our team reviews every report within 24 hours and removes content that breaks our terms.</p>
    </form>
  );
}

function Thanks({ text, onClose }) {
  return (
    <div>
      <p><Icon name="shield" size={18} /> Thanks. {text}</p>
      <button type="button" className="m-btn ghost" onClick={onClose}>Done</button>
    </div>
  );
}

// "⋯" button on a business page: report or block the business.
export function BusinessSafety({ businessId, slug, name, signedIn }) {
  const [step, setStep] = useState(null); // null | menu | report | sent
  const router = useRouter();
  const close = () => setStep(null);
  const block = () => {
    setList(BLOCK_COOKIE, businessId, true);
    tap();
    router.push("/m/client");
    router.refresh();
  };
  return (
    <>
      <button type="button" onClick={() => setStep("menu")} aria-label="More: report or block"><Icon name="more" size={22} /></button>
      {step && (
        <Sheet title={step === "report" ? "Report this business" : step === "sent" ? "Report sent" : name} onClose={close}>
          {step === "menu" && (
            <div className="m-list">
              <button type="button" className="m-row m-row-btn" onClick={() => setStep("report")}><Icon name="flag" size={20} /><div className="m-row-text"><b>Report this business</b><span>Fake, offensive or unsafe</span></div></button>
              <button type="button" className="m-row m-row-btn" onClick={block}><Icon name="x" size={20} /><div className="m-row-text"><b>Block this business</b><span>Hide it from Explore and search on this device</span></div></button>
            </div>
          )}
          {step === "report" && <ReportForm businessId={businessId} slug={slug} signedIn={signedIn} onDone={() => setStep("sent")} />}
          {step === "sent" && <Thanks text="We'll look at this business within 24 hours." onClose={close} />}
        </Sheet>
      )}
    </>
  );
}

// Small "Report" link under each review: report it or hide it.
export function ReviewSafety({ businessId, slug, reviewId, signedIn }) {
  const [step, setStep] = useState(null);
  const router = useRouter();
  const close = () => setStep(null);
  const hide = () => {
    setList(HIDE_COOKIE, reviewId, true);
    tap();
    close();
    router.refresh();
  };
  return (
    <>
      <button type="button" className="m-review-flag" onClick={() => setStep("menu")} aria-label="Report or hide this review"><Icon name="flag" size={13} /> Report</button>
      {step && (
        <Sheet title={step === "report" ? "Report this review" : step === "sent" ? "Report sent" : "This review"} onClose={close}>
          {step === "menu" && (
            <div className="m-list">
              <button type="button" className="m-row m-row-btn" onClick={() => setStep("report")}><Icon name="flag" size={20} /><div className="m-row-text"><b>Report this review</b><span>Offensive, fake or harassing</span></div></button>
              <button type="button" className="m-row m-row-btn" onClick={hide}><Icon name="x" size={20} /><div className="m-row-text"><b>Hide this review</b><span>You won&apos;t see it again on this device</span></div></button>
            </div>
          )}
          {step === "report" && <ReportForm businessId={businessId} slug={slug} reviewId={reviewId} signedIn={signedIn} onDone={() => { setList(HIDE_COOKIE, reviewId, true); setStep("sent"); }} />}
          {step === "sent" && <Thanks text="This review is hidden for you, and our team will look at it within 24 hours." onClose={() => { close(); router.refresh(); }} />}
        </Sheet>
      )}
    </>
  );
}

// Shown instead of a blocked business page.
export function UnblockButton({ businessId }) {
  const router = useRouter();
  return (
    <button type="button" className="m-btn ghost" onClick={() => { setList(BLOCK_COOKIE, businessId, false); router.refresh(); }}>Unblock</button>
  );
}
