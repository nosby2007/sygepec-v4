// Texts of the messages a business's customers (and the owner) receive automatically.
// Pure functions, shared by the server and the unit tests: nothing here may import
// server-only modules. Messages never carry prices or notes, only what a reminder
// card would show, because email and text are not private channels.
import { formatInZone, zoneLabel } from "@/lib/timezone";

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
// The "see you soon" reminder goes out between 1 and 3 hours before the start, so an
// hourly job always catches each booking once.
export const SOON_WINDOW = { fromMs: 1 * HOUR, toMs: 3 * HOUR };
// A booking made this close to its start already got its confirmation; no second ping.
export const SOON_SKIP_IF_BOOKED_WITHIN_MS = 3 * HOUR;
// Feedback is asked for between 2 hours and 2 days after the visit is marked done.
export const FEEDBACK_WINDOW = { fromMs: 2 * HOUR, toMs: 2 * DAY };
// "Time for your next appointment": 6 weeks after the last visit, and not after the
// customer counts as lapsed (90 days), when win-back campaigns take over.
export const REBOOK_AFTER_DAYS = 42;
export const REBOOK_UNTIL_DAYS = 90;

export const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "there";

export function dayLabel(ms, zone) {
  return formatInZone(ms, zone, { weekday: "long", month: "long", day: "numeric" });
}

export function timeLabel(ms, zone) {
  return `${formatInZone(ms, zone, { hour: "numeric", minute: "2-digit" })} ${zoneLabel(zone, new Date(ms))}`;
}

const SITE_DEFAULT = "https://innovacaresoftware.com";
const abs = (site, path) => (path ? (/^https?:\/\//.test(path) ? path : `${site || SITE_DEFAULT}${path}`) : "");

export function fullAddress(profile) {
  const cityLine = [profile?.city, [profile?.state, profile?.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return [profile?.address, cityLine].filter(Boolean).join(", ");
}

// Signature under every email: the business, never the platform.
export function signature(profile) {
  return [`— ${profile?.name || "Your salon"}`, profile?.phone, fullAddress(profile)].filter(Boolean).join("\n");
}

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const safeHref = (url) => (/^https:\/\//.test(String(url || "")) || /^http:\/\/localhost/.test(String(url || "")) ? esc(url) : "");

// The HTML version of a customer email: a simple card that email apps render the same way
// (tables and inline styles only), signed by the business. The plain text stays alongside.
export function emailHtml({ business, heading, greeting, line, details = [], button = null, note = "", profile }) {
  const href = button ? safeHref(button.url) : "";
  const rows = details.map(([label, value]) =>
    `<tr><td style="padding:6px 0;color:#6b7280;font-size:14px;width:84px;vertical-align:top">${esc(label)}</td><td style="padding:6px 0;color:#111827;font-size:14px;font-weight:600">${esc(value)}</td></tr>`).join("");
  const phone = profile?.phone ? `<a href="tel:${esc(String(profile.phone).replace(/[^\d+]/g, ""))}" style="color:#4b5563;text-decoration:none">${esc(profile.phone)}</a>` : "";
  const footer = [phone, esc(fullAddress(profile))].filter(Boolean).join(" &middot; ");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e5e7eb">
<tr><td style="background:#0f1e33;padding:20px 28px;color:#ffffff;font-size:18px;font-weight:700">${esc(business || "Your appointment")}</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#111827">${esc(heading)}</h1>
<p style="margin:0 0 6px;font-size:15px;color:#374151">${esc(greeting)}</p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.55;color:#374151">${esc(line)}</p>
${rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:10px 16px;margin:0 0 22px">${rows}</table>` : ""}
${href ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px"><tr><td style="border-radius:999px;background:#1e63d6"><a href="${href}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${esc(button.label)}</a></td></tr></table>` : ""}
${note ? `<p style="margin:0;font-size:13px;color:#6b7280">${esc(note)}</p>` : ""}
</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #e5e7eb;font-size:13px;line-height:1.5;color:#4b5563"><b style="color:#111827">${esc(business)}</b>${footer ? `<br>${footer}` : ""}</td></tr>
</table></td></tr></table></body></html>`;
}

// booking: { customerName, serviceName, startMs, timeZone, status, staffName }
// kind: NEW (just booked), CONFIRMED (owner confirmed a request), MOVED, CANCELLED, DAY_BEFORE, SOON
export function customerMessage(kind, booking, profile, { manageUrl = "", site = SITE_DEFAULT } = {}) {
  const zone = booking.timeZone || "America/New_York";
  const business = profile?.name || "us";
  const day = dayLabel(booking.startMs, zone);
  const time = timeLabel(booking.startMs, zone);
  const service = booking.serviceName || "appointment";
  const withWho = booking.staffName ? ` with ${booking.staffName}` : "";
  const manage = abs(site, manageUrl);
  const page = profile?.slug ? abs(site, `/business/${profile.slug}`) : "";
  const changeLine = manage ? `Need to change or cancel? ${manage}` : profile?.phone ? `Need to change it? Call ${profile.phone}.` : "";

  const variants = {
    NEW: booking.status === "CONFIRMED"
      ? { subject: `Booked: ${service} on ${day}`, line: `Your ${service}${withWho} at ${business} is booked for ${day} at ${time}.`, sms: `Booked: ${service} on ${day} at ${time}.` }
      : { subject: `Request received: ${service} on ${day}`, line: `We received your request for ${service}${withWho} on ${day} at ${time}. ${business} will confirm it shortly.`, sms: `Request received for ${service} on ${day} at ${time}. We will confirm shortly.` },
    CONFIRMED: { subject: `Confirmed: ${service} on ${day}`, line: `Good news: your ${service} at ${business} on ${day} at ${time} is confirmed.`, sms: `Confirmed: ${service} on ${day} at ${time}.` },
    MOVED: { subject: `New time: ${service} on ${day}`, line: `Your ${service} at ${business} is now on ${day} at ${time}.`, sms: `Your ${service} is now on ${day} at ${time}.` },
    CANCELLED: { subject: `Cancelled: ${service} on ${day}`, line: `Your ${service} at ${business} on ${day} at ${time} was cancelled.`, sms: `Your ${service} on ${day} at ${time} was cancelled.` },
    DAY_BEFORE: { subject: `Reminder: ${service} on ${day} at ${time}`, line: `A reminder of your ${service}${withWho} at ${business} on ${day} at ${time}.`, sms: `Reminder: ${service} ${day} at ${time}.` },
    SOON: { subject: `See you soon: ${service} at ${time}`, line: `See you soon! Your ${service} at ${business} starts today at ${time}.${fullAddress(profile) ? ` Address: ${fullAddress(profile)}.` : ""}`, sms: `See you soon! Your ${service} starts today at ${time}.` },
  };
  const v = variants[kind];
  if (!v) throw new Error(`Unknown message kind ${kind}`);
  const showChange = kind !== "CANCELLED";
  const rebook = !showChange && page ? `${page}/book` : "";
  const text = [
    `Hi ${firstName(booking.customerName)},`, "", v.line,
    ...(rebook ? ["", `Book a new time any day: ${rebook}`] : []),
    ...(showChange && changeLine ? ["", changeLine] : []),
    "", signature(profile),
  ].join("\n");
  // A short link (/b/<code>) fits in a text. An old long link (≈700 characters) would be
  // cut at the provider's limit together with the opt-out footer, so it stays email-only.
  const shortManage = manage.length <= 80 ? manage : "";
  const smsHelp = !showChange ? "" : shortManage ? ` Change or cancel: ${shortManage}` : manage ? " To change it, use the link in your email" : "";
  const sms = shortManage && showChange
    ? `${business}: ${v.sms}${smsHelp}`
    : `${business}: ${v.sms}${smsHelp}${smsHelp && profile?.phone ? ` or call ${profile.phone}.` : smsHelp ? "." : profile?.phone && showChange ? ` Questions? Call ${profile.phone}.` : ""}`;
  const html = emailHtml({
    business: profile?.name || "",
    heading: {
      NEW: booking.status === "CONFIRMED" ? "You're booked" : "Request received",
      CONFIRMED: "Your booking is confirmed", MOVED: "Your booking has a new time", CANCELLED: "Your booking was cancelled",
      DAY_BEFORE: "Appointment reminder", SOON: "See you soon",
    }[kind],
    greeting: `Hi ${firstName(booking.customerName)},`,
    line: v.line,
    details: [
      ["Service", service],
      ["When", `${day} at ${time}`],
      ...(booking.staffName ? [["With", booking.staffName]] : []),
      ...(fullAddress(profile) ? [["Where", fullAddress(profile)]] : []),
    ],
    button: showChange && manage ? { label: "View, change or cancel", url: manage } : rebook ? { label: "Book a new time", url: rebook } : null,
    note: showChange && !manage && profile?.phone ? `Need to change it? Call ${profile.phone}.` : showChange && manage ? "This link is personal to you. Please don't share it." : "",
    profile,
  });
  return { subject: v.subject, text, sms, html };
}

// event: NEW, CANCELLED (by the customer), MOVED (by the customer)
export function ownerAlert(event, booking, profile, { site = SITE_DEFAULT } = {}) {
  const zone = booking.timeZone || profile?.booking?.timeZone || "America/New_York";
  const when = `${dayLabel(booking.startMs, zone)} at ${timeLabel(booking.startMs, zone)}`;
  const who = booking.customerName || "A customer";
  const head = {
    NEW: booking.status === "CONFIRMED" ? "New booking" : "New booking request (to confirm)",
    CANCELLED: "Booking cancelled by the customer",
    MOVED: "Booking moved by the customer",
  }[event];
  if (!head) throw new Error(`Unknown alert ${event}`);
  const contact = [booking.customerPhone, booking.customerEmail].filter(Boolean).join(" · ");
  const link = abs(site, "/portal/business/bookings");
  const text = [
    `${head}: ${booking.serviceName}${booking.staffName ? ` with ${booking.staffName}` : ""}`,
    `When: ${when}`,
    `Customer: ${who}${contact ? ` (${contact})` : ""}`,
    ...(booking.notes && event === "NEW" ? [`Notes: ${booking.notes}`] : []),
    ...(event === "CANCELLED" && booking.cancelReason ? [`Reason: ${booking.cancelReason}`] : []),
    "",
    `Open your bookings: ${link}`,
  ].join("\n");
  const sms = `${head}: ${booking.serviceName}, ${when}, ${who}. ${link}`;
  return { subject: `${head}: ${booking.serviceName}, ${when}`, text, sms };
}

export function feedbackMessage(booking, profile, url) {
  const text = [
    `Hi ${firstName(booking.customerName)},`,
    "",
    `Thank you for visiting ${profile?.name || "us"}! How was your ${booking.serviceName}? It takes 30 seconds and helps us a lot:`,
    url,
    "",
    signature(profile),
  ].join("\n");
  return { subject: `How was your ${booking.serviceName}?`, text };
}

export function rebookMessage(customer, profile, { lastService, site = SITE_DEFAULT } = {}) {
  const book = profile?.slug ? abs(site, `/business/${profile.slug}/book`) : "";
  const text = [
    `Hi ${firstName(customer.name)},`,
    "",
    `It has been a few weeks since your ${lastService || "last visit"} at ${profile?.name || "our salon"}. Ready for a fresh look? Pick a time that suits you:`,
    book,
    "",
    signature(profile),
  ].join("\n");
  return { subject: `Time for your next appointment at ${profile?.name || "our salon"}?`, text };
}

// Pure selectors used by the scheduled job (rows are raw bizBookings documents).
export function dueSoon(rows, nowMs) {
  return rows.filter((b) =>
    b.status === "CONFIRMED" && !b.soonReminderSentAt &&
    b.startMs >= nowMs + SOON_WINDOW.fromMs && b.startMs < nowMs + SOON_WINDOW.toMs &&
    !(Date.parse(b.createdAt) > b.startMs - SOON_SKIP_IF_BOOKED_WITHIN_MS));
}

export function dueFeedback(rows, nowMs) {
  return rows.filter((b) => {
    if (b.status !== "COMPLETED" || b.feedbackRequestedAt || !b.customerEmail) return false;
    const doneAt = Date.parse(b.updatedAt) || b.startMs;
    return doneAt <= nowMs - FEEDBACK_WINDOW.fromMs && doneAt > nowMs - FEEDBACK_WINDOW.toMs;
  });
}

// One nudge per customer and last visit: consented, not opted out, last completed visit
// 42–90 days ago, nothing booked since, and not already nudged after that visit.
export function dueRebook({ customers, bookings, optedOut = new Set(), hash = (e) => e, nowMs }) {
  const norm = (e) => String(e || "").trim().toLowerCase();
  const byEmail = new Map();
  for (const b of bookings) {
    const key = norm(b.customerEmail);
    if (!key) continue;
    const entry = byEmail.get(key) || { lastDone: null, upcoming: false };
    if (b.status === "COMPLETED" && (!entry.lastDone || b.startMs > entry.lastDone.startMs)) entry.lastDone = b;
    if ((b.status === "CONFIRMED" || b.status === "REQUESTED") && b.startMs > nowMs) entry.upcoming = true;
    byEmail.set(key, entry);
  }
  const out = [];
  for (const c of customers) {
    const key = norm(c.email);
    if (!key || !c.marketingConsent || optedOut.has(hash(key))) continue;
    const entry = byEmail.get(key);
    if (!entry?.lastDone || entry.upcoming) continue;
    const age = nowMs - entry.lastDone.startMs;
    if (age < REBOOK_AFTER_DAYS * DAY || age > REBOOK_UNTIL_DAYS * DAY) continue;
    if (c.rebookNudgeAt && Date.parse(c.rebookNudgeAt) > entry.lastDone.startMs) continue;
    out.push({ customer: c, last: entry.lastDone });
  }
  return out;
}
