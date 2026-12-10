// Texts of the messages a business's customers (and the owner) receive automatically.
// Pure functions, shared by the server and the unit tests: nothing here may import
// server-only modules. Messages never carry prices or notes, only what a reminder
// card would show, because email and text are not private channels.
import { formatInZone, zoneLabel } from "@/lib/timezone";
import { mediaUrl } from "@/lib/business-display";
import { countryInfo, isUs, regionName } from "@/lib/regions";

const durationLabel = (minutes) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
};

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
  if (!isUs(profile)) {
    const region = regionName(profile?.state, profile);
    const place = [profile?.city, region && region !== profile?.city ? region : ""].filter(Boolean).join(", ");
    return [profile?.address, [place, profile?.zip].filter(Boolean).join(" "), countryInfo(profile).label].filter(Boolean).join(", ");
  }
  const cityLine = [profile?.city, [profile?.state, profile?.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return [profile?.address, cityLine].filter(Boolean).join(", ");
}

// Signature under every email: the business, never the platform.
export function signature(profile) {
  return [`— ${profile?.name || "Your salon"}`, profile?.phone, fullAddress(profile)].filter(Boolean).join("\n");
}

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const safeHref = (url) => (/^https:\/\//.test(String(url || "")) || /^http:\/\/localhost/.test(String(url || "")) ? esc(url) : "");

// Google Calendar "add event" link for a booking (UTC times).
export function calendarUrl({ title, startMs, endMs, location = "", details = "" }) {
  const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${stamp(startMs)}/${stamp(endMs)}`, ...(location ? { location } : {}), ...(details ? { details } : {}) });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

const initialsOf = (name) => String(name || "").trim().split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase() || "•";

// The HTML version of an email: a branded card that email apps render the same way
// (tables and inline styles only). The plain text stays alongside.
//   business  the name in the header; logoUrl its logo (absolute https), else initials
//   when      { day, time } shown large under the title, like an appointment card
//   details   [label, value] rows; button / secondary  { label, url }
//   footer    "business" (signed by the salon, with phone and address) or "platform"
//   pageUrl   the business's public page, offered in the closing band
export function emailHtml({ business, logoUrl = "", heading, greeting, line, when = null, details = [], button = null, secondary = null, note = "", profile, footer = "business", pageUrl = "", brand = "InnovaBook", tagline = "Booking, payments and books for local businesses." }) {
  const href = button ? safeHref(button.url) : "";
  const href2 = secondary ? safeHref(secondary.url) : "";
  const logo = safeHref(logoUrl);
  const badge = logo
    ? `<img src="${logo}" width="56" height="56" alt="" style="display:block;width:56px;height:56px;border-radius:50%;object-fit:cover;border:3px solid #ffffff">`
    : `<div style="width:56px;height:56px;line-height:56px;border-radius:50%;background:#1e63d6;color:#ffffff;font-size:20px;font-weight:800;text-align:center;border:3px solid #ffffff">${esc(initialsOf(business))}</div>`;
  const rows = details.map(([label, value]) =>
    `<tr><td style="padding:9px 0;color:#6b7280;font-size:14px;width:92px;vertical-align:top;border-bottom:1px solid #eef0f3">${esc(label)}</td><td style="padding:9px 0;color:#111827;font-size:15px;font-weight:600;border-bottom:1px solid #eef0f3">${esc(value)}</td></tr>`).join("");
  const phone = profile?.phone ? `<a href="tel:${esc(String(profile.phone).replace(/[^\d+]/g, ""))}" style="color:#1e63d6;text-decoration:none;font-weight:600">${esc(profile.phone)}</a>` : "";
  const address = fullAddress(profile);
  const map = address ? `<a href="https://maps.google.com/?q=${encodeURIComponent(address)}" style="color:#4b5563;text-decoration:underline">${esc(address)}</a>` : "";
  const contact = [phone, map].filter(Boolean).join("<br>");
  const page = safeHref(pageUrl);
  const signed = footer === "business"
    ? `<b style="color:#111827;font-size:15px">${esc(business)}</b>${contact ? `<br>${contact}` : ""}`
    : `<b style="color:#111827;font-size:15px">${esc(brand)}</b><br>${esc(tagline)}`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:#eef1f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(line)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f5"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 2px 12px rgba(15,30,51,0.08)">
<tr><td style="background:#0f1e33;background-image:linear-gradient(135deg,#0f1e33,#1e3a66);padding:26px 28px 34px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="vertical-align:middle">${badge}</td><td style="vertical-align:middle;padding-left:14px;color:#ffffff;font-size:19px;font-weight:700;line-height:1.25">${esc(business || "Your appointment")}</td></tr></table>
</td></tr>
<tr><td style="padding:0 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:-18px;background:#ffffff;border-radius:14px;border:1px solid #e5e7eb"><tr><td style="padding:22px 22px 6px">
<h1 style="margin:0 0 6px;font-size:24px;line-height:1.25;color:#0f1e33">${esc(heading)}</h1>
${when ? `<p style="margin:0 0 14px;font-size:17px;font-weight:700;color:#1e63d6">${esc(when.day)}<br><span style="color:#111827">${esc(when.time)}</span></p>` : ""}
</td></tr></table></td></tr>
<tr><td style="padding:18px 28px 6px">
<p style="margin:0 0 6px;font-size:15px;color:#374151">${esc(greeting)}</p>
<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#374151">${esc(line)}</p>
${rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px">${rows}</table>` : ""}
${href ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px"><tr><td align="center" style="border-radius:12px;background:#1e63d6"><a href="${href}" style="display:block;padding:15px 20px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px">${esc(button.label)}</a></td></tr></table>` : ""}
${href2 ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px"><tr><td align="center" style="border-radius:12px;border:1.5px solid #c9d2df"><a href="${href2}" style="display:block;padding:13px 20px;font-size:15px;font-weight:700;color:#0f1e33;text-decoration:none;border-radius:12px">${esc(secondary.label)}</a></td></tr></table>` : ""}
${note ? `<p style="margin:6px 0 0;font-size:13px;line-height:1.5;color:#6b7280">${esc(note)}</p>` : ""}
</td></tr>
<tr><td style="padding:20px 28px 24px;font-size:14px;line-height:1.6;color:#4b5563">${signed}</td></tr>
<tr><td style="background:#0f1e33;padding:20px 28px;text-align:center;color:#c9d2df;font-size:13px;line-height:1.6">
${page ? `<b style="color:#ffffff;font-size:15px">Book again in seconds</b><br>See services, prices and open times any day.<br>
<a href="${page}" style="display:inline-block;margin-top:10px;padding:9px 18px;border-radius:999px;background:#ffffff;color:#0f1e33;font-weight:700;text-decoration:none">Visit ${esc(business || "our page")}</a>
<div style="margin-top:14px;color:#8fa0b8;font-size:12px">` : `<div style="color:#8fa0b8;font-size:12px">`}Sent with ${esc(brand)}${footer === "business" && business ? ` on behalf of ${esc(business)}` : ""}.</div>
</td></tr>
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
    logoUrl: profile?.logoPath ? abs(site, mediaUrl(profile.logoPath)) : "",
    when: { day, time },
    details: [
      ["Service", service],
      ...(booking.durationMinutes ? [["Duration", durationLabel(booking.durationMinutes)]] : []),
      ...(booking.staffName ? [["With", booking.staffName]] : []),
      ...(fullAddress(profile) ? [["Where", fullAddress(profile)]] : []),
      ["Status", kind === "CANCELLED" ? "Cancelled" : booking.status === "REQUESTED" && kind === "NEW" ? "Waiting for confirmation" : "Confirmed"],
    ],
    button: showChange && manage ? { label: "View, change or cancel", url: manage } : rebook ? { label: "Book a new time", url: rebook } : null,
    // A confirmed time can go straight into the customer's calendar.
    secondary: showChange && booking.status !== "REQUESTED" && kind !== "SOON" ? {
      label: "Add to calendar",
      url: calendarUrl({
        title: `${service} at ${profile?.name || "my appointment"}`, startMs: booking.startMs,
        endMs: booking.endMs || booking.startMs + (booking.durationMinutes || 60) * 60_000,
        location: fullAddress(profile), details: manage ? `Change or cancel: ${manage}` : "",
      }),
    } : null,
    note: showChange && !manage && profile?.phone ? `Need to change it? Call ${profile.phone}.` : showChange && manage ? "This link is personal to you. Please don't share it." : "",
    profile,
    pageUrl: kind === "CANCELLED" ? "" : page,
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
  const html = emailHtml({
    business: profile?.name || "Your business",
    logoUrl: profile?.logoPath ? abs(site, mediaUrl(profile.logoPath)) : "",
    heading: head,
    when: { day: dayLabel(booking.startMs, zone), time: timeLabel(booking.startMs, zone) },
    greeting: "Hi,",
    line: event === "NEW"
      ? booking.status === "CONFIRMED" ? `${who} booked ${booking.serviceName} online. It is already on your calendar.` : `${who} asked for ${booking.serviceName}. Confirm or decline it from your bookings.`
      : event === "CANCELLED" ? `${who} cancelled ${booking.serviceName}. The time is free again for other clients.` : `${who} moved ${booking.serviceName} to the time below.`,
    details: [
      ["Service", booking.serviceName],
      ...(booking.staffName ? [["With", booking.staffName]] : []),
      ["Customer", who],
      ...(booking.customerPhone ? [["Phone", booking.customerPhone]] : []),
      ...(booking.customerEmail ? [["Email", booking.customerEmail]] : []),
      ...(booking.notes && event === "NEW" ? [["Notes", booking.notes]] : []),
      ...(event === "CANCELLED" && booking.cancelReason ? [["Reason", booking.cancelReason]] : []),
    ],
    button: { label: booking.status === "REQUESTED" && event === "NEW" ? "Confirm or decline" : "Open your bookings", url: link },
    note: "You get these alerts at your business email. Turn on notifications in the InnovaBook Business app to get them on your phone.",
    profile, footer: "platform",
  });
  return { subject: `${head}: ${booking.serviceName}, ${when}`, text, sms, html };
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
  const html = emailHtml({
    business: profile?.name || "", logoUrl: profile?.logoPath ? abs(SITE_DEFAULT, mediaUrl(profile.logoPath)) : "",
    heading: "How was your visit?", greeting: `Hi ${firstName(booking.customerName)},`,
    line: `Thank you for visiting ${profile?.name || "us"}! How was your ${booking.serviceName}? It takes 30 seconds and helps us a lot.`,
    button: { label: "Rate your visit ★★★★★", url }, profile,
    pageUrl: profile?.slug ? abs(SITE_DEFAULT, `/business/${profile.slug}`) : "",
  });
  return { subject: `How was your ${booking.serviceName}?`, text, html };
}

// The owner's Google review link (Google Business Profile › "Ask for reviews"), kept in
// profile.booking because bizProfiles' rules accept no new top-level field. https only.
export function googleReviewUrl(profile) {
  const url = String(profile?.booking?.googleReviewUrl || "");
  return /^https:\/\/\S+$/.test(url) ? url : "";
}

// Sent right after checkout: thanks, then a review in InnovaBook (the private feedback
// link) and, when the owner set one, on Google.
export function thankYouMessage(booking, profile, { feedbackUrl, site = SITE_DEFAULT } = {}) {
  const business = profile?.name || "us";
  const google = googleReviewUrl(profile);
  const service = booking.serviceName || "visit";
  const line = `Thank you for choosing ${business} for your ${service}! We hope you love it. Would you share how it went? It takes 30 seconds and helps a small business a lot.`;
  const text = [
    `Hi ${firstName(booking.customerName)},`, "", line, "",
    `Rate your visit: ${feedbackUrl}`,
    ...(google ? [`Review us on Google: ${google}`] : []),
    "", signature(profile),
  ].join("\n");
  const sms = `${business}: Thank you for your visit! Tell us how it went: ${feedbackUrl}`;
  const html = emailHtml({
    business: profile?.name || "", logoUrl: profile?.logoPath ? abs(site, mediaUrl(profile.logoPath)) : "",
    heading: "Thank you for your visit", greeting: `Hi ${firstName(booking.customerName)},`, line,
    button: { label: "Rate your visit ★★★★★", url: feedbackUrl },
    secondary: google ? { label: "Review us on Google", url: google } : null,
    profile, pageUrl: profile?.slug ? abs(site, `/business/${profile.slug}`) : "",
  });
  return { subject: `Thank you for visiting ${business}`, text, sms, html };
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
  const html = emailHtml({
    business: profile?.name || "", logoUrl: profile?.logoPath ? abs(site, mediaUrl(profile.logoPath)) : "",
    heading: "Time for your next visit?", greeting: `Hi ${firstName(customer.name)},`,
    line: `It has been a few weeks since your ${lastService || "last visit"} at ${profile?.name || "our salon"}. Ready for a fresh look? Pick a time that suits you.`,
    button: book ? { label: "Book my next appointment", url: book } : null, profile,
  });
  return { subject: `Time for your next appointment at ${profile?.name || "our salon"}?`, text, html };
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
