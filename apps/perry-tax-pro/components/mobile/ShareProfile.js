"use client";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import Icon from "@/components/Icon";
import { shareLink, tap } from "@/components/mobile/native";

// Share Profile: the public page link (copy, text it, share) and a QR code for the front
// desk, a mirror or business cards. The printable card is drawn here from the page link,
// so nothing is uploaded.
const W = 1200;
const H = 1600;

async function drawCard(canvas, { url, name }) {
  const ctx = canvas.getContext("2d");
  canvas.width = W;
  canvas.height = H;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#0f1e33";
  ctx.fillRect(0, 0, W, 300);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 46px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillText("Book online", W / 2, 120);
  let size = 78;
  ctx.font = `800 ${size}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
  while (ctx.measureText(name).width > W - 120 && size > 36) {
    size -= 4;
    ctx.font = `800 ${size}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
  }
  ctx.fillText(name, W / 2, 225);
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, url, { width: 860, margin: 0, errorCorrectionLevel: "M", color: { dark: "#0f1e33", light: "#ffffff" } });
  ctx.drawImage(qr, (W - 860) / 2, 380);
  ctx.fillStyle = "#111827";
  ctx.font = "700 54px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillText("Scan to see services and book", W / 2, 1335);
  ctx.fillStyle = "#4b5563";
  ctx.font = "400 34px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillText(url.replace(/^https?:\/\//, ""), W / 2, 1405);
  ctx.fillStyle = "#9ca3af";
  ctx.font = "500 28px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillText("Powered by InnovaBook", W / 2, 1530);
}

const fileName = (name) => `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "my-business"}-qr.png`;

export default function ShareProfile({ url, name }) {
  const canvas = useRef(null);
  const [svg, setSvg] = useState("");
  const [note, setNote] = useState("");
  const say = (text) => { setNote(text); setTimeout(() => setNote(""), 3000); };

  useEffect(() => {
    QRCode.toString(url, { type: "svg", margin: 1, width: 260, color: { dark: "#0f1e33", light: "#ffffff" } }).then(setSvg).catch(() => setSvg(""));
    if (canvas.current) drawCard(canvas.current, { url, name }).catch(() => {});
  }, [url, name]);

  const pngFile = () => new Promise((resolve) => canvas.current.toBlob((blob) => resolve(blob ? new File([blob], fileName(name), { type: "image/png" }) : null), "image/png"));

  const copy = async () => {
    tap();
    try {
      await navigator.clipboard.writeText(url);
      say("Link copied.");
    } catch {
      say("Copy did not work. Press and hold the link to copy it.");
    }
  };

  const shareQr = async () => {
    tap();
    const file = await pngFile();
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name, text: `Scan to book with ${name}` });
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    const r = await shareLink({ title: name, text: `Book with ${name} online:`, url });
    if (r === "copied") say("Link copied.");
  };

  const download = async () => {
    tap();
    const file = await pngFile();
    if (!file) return say("The image could not be made. Please try again.");
    // In the apps, the share sheet has "Save Image"; in a browser the file downloads.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    const href = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = href;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 5000);
    say("QR code saved.");
  };

  const sms = `sms:?&body=${encodeURIComponent(`Book with ${name} online: ${url}`)}`;
  return (
    <>
      <div className="m-card m-share">
        <h3>Profile link</h3>
        <button type="button" className="m-share-link" onClick={copy} aria-label="Copy your page link">{url.replace(/^https?:\/\//, "")}</button>
        <p>Share your link on social media, by text or in a direct message so clients can book you directly.</p>
        <div className="m-list m-gap" style={{ border: 0, borderRadius: 0 }}>
          <button type="button" className="m-row" onClick={copy}><div className="m-row-text"><b>Copy link</b></div><Icon name="copy" size={22} /></button>
          <a className="m-row" href={sms}><div className="m-row-text"><b>Send link via message</b></div><Icon name="mail" size={22} /></a>
          <button type="button" className="m-row" onClick={async () => { tap(); const r = await shareLink({ title: name, text: `Book with ${name} online:`, url }); if (r === "copied") say("Link copied."); }}><div className="m-row-text"><b>Share link</b></div><Icon name="share" size={22} /></button>
        </div>
      </div>

      <div className="m-card m-share">
        <h3>Profile QR code</h3>
        <p>Download your QR code and put it in your front window, at your desk, on flyers or on your business cards.</p>
        {/* Generated locally from your own page link; contains no script. */}
        <div className="m-qr big" dangerouslySetInnerHTML={{ __html: svg }} />
        <div className="m-btns two">
          <button type="button" className="m-btn ghost" onClick={shareQr}><Icon name="share" size={18} /> Share</button>
          <button type="button" className="m-btn" onClick={download}><Icon name="download" size={18} /> Download</button>
        </div>
        <p className="m-sub" style={{ margin: "12px 0 0", fontSize: 13 }}>The download is a printable card with your business name and the code.</p>
      </div>
      <canvas ref={canvas} hidden />
      {note && <div className="m-toast" role="status">{note}</div>}
    </>
  );
}
