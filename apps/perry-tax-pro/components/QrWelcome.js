"use client";
import { useState } from "react";
import Icon from "@/components/Icon";
import "./qr-welcome.css";

// The first screen after scanning a business's QR code (its card, mirror or front desk):
// a short animated welcome to InnovaBook, then "Let's start" opens the business page
// underneath. The QR code carries ?src=qr (components/mobile/ShareProfile.js); the
// welcome is drawn by the server, so it is there from the first frame.
export default function QrWelcome({ name }) {
  const [open, setOpen] = useState(true);
  const [leaving, setLeaving] = useState(false);
  if (!open) return null;
  const start = () => {
    setLeaving(true);
    // A reload or a shared link opens the business page itself, not the welcome again.
    const url = new URL(window.location.href);
    url.searchParams.delete("src");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    setTimeout(() => setOpen(false), 380);
  };
  return (
    <div className={`qrw${leaving ? " qrw-out" : ""}`} role="dialog" aria-modal="true" aria-labelledby="qrw-title">
      <div className="qrw-orbit" aria-hidden="true">
        <span className="qrw-bubble b1"><Icon name="calendar" size={28} /></span>
        <span className="qrw-bubble b2"><Icon name="store" size={26} /></span>
        <span className="qrw-bubble b3"><Icon name="receipt" size={26} /></span>
        <span className="qrw-bubble b4"><Icon name="star" size={22} /></span>
        <span className="qrw-core"><Icon name="sparkle" size={40} /></span>
      </div>
      <div className="qrw-text">
        <p className="qrw-kicker">Welcome to InnovaBook</p>
        <h1 id="qrw-title">Book every business you love, all in one place.</h1>
        <p className="qrw-sub">And when tax season comes, get ready right here too.</p>
      </div>
      <div className="qrw-cta">
        <button type="button" className="qrw-btn" onClick={start} autoFocus>
          Let&apos;s start <Icon name="arrow" size={20} />
        </button>
        {name && <p className="qrw-next">Next: {name}</p>}
      </div>
    </div>
  );
}
