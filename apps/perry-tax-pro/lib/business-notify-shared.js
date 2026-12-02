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
  const changeLine = manage ? `Need to change or cancel? Use your private link: ${manage}` : profile?.phone ? `Need to change it? Call ${profile.phone}.` : "";

  const variants = {
    NEW: booking.status === "CONFIRMED"
      ? { subject: `Booked: ${service} on ${day}`, line: `Your ${service}${withWho} at ${business} is booked for ${day} at ${time}.`, sms: `Booked: ${service} on ${day} at ${time}.` }
      : { subject: `Request received: ${service} on ${day}`, line: `We received your request for ${service}${withWho} on ${day} at ${time}. ${business} will confirm it shortly.`, sms: `Request received for ${service} on ${day} at ${time}. We will confirm shortly.` },
    CONFIRMED: { subject: `Confirmed: ${service} on ${day}`, line: `Good news: your ${service} at ${business} on ${day} at ${time} is confirmed.`, sms: `Confirmed: ${service} on ${day} at ${time}.` },
    MOVED: { subject: `New time: ${service} on ${day}`, line: `Your ${service} at ${business} is now on ${day} at ${time}.`, sms: `Your ${service} is now on ${day} at ${time}.` },
    CANCELLED: { subject: `Cancelled: ${service} on ${day}`, line: `Your ${service} at ${business} on ${day} at ${time} was cancelled.${page ? ` Book a new time any day: ${page}/book` : ""}`, sms: `Your ${service} on ${day} at ${time} was cancelled.` },
    DAY_BEFORE: { subject: `Reminder: ${service} on ${day} at ${time}`, line: `A reminder of your ${service}${withWho} at ${business} on ${day} at ${time}.`, sms: `Reminder: ${service} ${day} at ${time}.` },
    SOON: { subject: `See you soon: ${service} at ${time}`, line: `See you soon! Your ${service} at ${business} starts today at ${time}.${fullAddress(profile) ? ` Address: ${fullAddress(profile)}.` : ""}`, sms: `See you soon! Your ${service} starts today at ${time}.` },
  };
  const v = variants[kind];
  if (!v) throw new Error(`Unknown message kind ${kind}`);
  const showChange = kind !== "CANCELLED";
  const text = [`Hi ${firstName(booking.customerName)},`, "", v.line, ...(showChange && changeLine ? ["", changeLine] : []), "", signature(profile)].join("\n");
  // The private link (≈700 characters) is email-only: in a text it would be cut at the
  // provider's limit together with the opt-out footer.
  const smsHelp = !showChange ? "" : manage ? " To change it, use the link in your email" : "";
  const sms = `${business}: ${v.sms}${smsHelp}${smsHelp && profile?.phone ? ` or call ${profile.phone}.` : smsHelp ? "." : profile?.phone && showChange ? ` Questions? Call ${profile.phone}.` : ""}`;
  return { subject: v.subject, text, sms };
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
