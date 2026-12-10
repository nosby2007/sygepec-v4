import "server-only";
import { getDocument } from "@/lib/firebase";
import { notify } from "@/lib/inbox";
import { serviceToken } from "@/lib/service-identity";
import { mailerConfigured, sendEmail } from "@/lib/mailer";
import { sendConsentedSms } from "@/lib/sms-consent";
import { customerMessage, ownerAlert } from "@/lib/business-notify-shared";

// Messages sent on behalf of a business, branded with its name (never "InnovaCare Tax"),
// with replies going to the business's own email. Each channel stays off until its
// provider is configured. A notification must never break or undo a booking, so every
// function here swallows provider errors and reports which channels went out.
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";

export async function emailForBusiness(profile, { to, subject, text, html, unsubscribeUrl, oneClickUrl }) {
  if (!mailerConfigured() || !to) return false;
  return sendEmail({ to, subject, text, html, unsubscribeUrl, oneClickUrl, replyTo: profile?.email || undefined, fromName: profile?.name }).then(() => true, () => false);
}

// Customers get texts only if they agreed for this business (scope biz_<uid>); the owner's
// alerts need the owner's own opt-in (scope owner_<uid>). See lib/sms-consent.js.
export async function textForBusiness(profile, { to, body, audience = "customer" }) {
  const id = profile?.businessId || profile?.ownerUid;
  if (!to || !id) return false;
  // Keep the opt-out footer whole: trim the message itself if it is too long.
  // Carriers require every text to name its sender: the business for customers, us for owners.
  const footer = " Reply STOP to opt out.";
  const sender = audience === "owner" ? "InnovaCare Business" : String(profile?.name || "").trim().slice(0, 60);
  const raw = String(body).replace(/\s*Reply STOP to opt out\.?\s*$/i, "");
  const main = sender && !raw.startsWith(`${sender}:`) ? `${sender}: ${raw}` : raw;
  const text = `${main.length + footer.length > 600 ? `${main.slice(0, 597 - footer.length)}…` : main}${footer}`;
  return sendConsentedSms({ to, body: text, scope: `${audience === "owner" ? "owner" : "biz"}_${id}` }).then(() => true, () => false);
}

async function both(profile, { email, phone, message, audience = "customer" }) {
  const sent = [];
  if (await emailForBusiness(profile, { to: email, subject: message.subject, text: message.text, html: message.html })) sent.push("email");
  if (await textForBusiness(profile, { to: phone, body: message.sms, audience })) sent.push("text");
  return sent;
}

// The customer hears about their booking. booking is the stored record.
// The SMS text without its trailing link: the notification opens the app instead.
const pushText = (sms) => String(sms || "").replace(/\s*https?:\/\/\S+\s*$/, "");

export async function pushToClient(bookingId, note) {
  const token = await serviceToken().catch(() => null);
  const row = token ? await getDocument(`clientBookings/${bookingId}`, token).catch(() => null) : null;
  if (row?.ownerUid) await notify(row.ownerUid, "client", { kind: "appointment", ...note });
}

export async function notifyCustomer(kind, booking, profile, { manageUrl } = {}) {
  try {
    const message = customerMessage(kind, booking, profile, { manageUrl, site: SITE });
    // A client who booked from the InnovaBook app also gets it on their phone.
    if (booking.id) await pushToClient(booking.id, { title: message.subject, body: message.sms || message.subject, link: "/m/client/bookings" });
    return await both(profile, { email: booking.customerEmail, phone: booking.customerPhone, message });
  } catch (error) {
    console.warn(JSON.stringify({ event: "business.notify.customer.failed", kind, error: String(error?.message || error).slice(0, 200) }));
    return [];
  }
}

// The owner hears about what customers did online, at the business's public email and
// phone (the contact details on the profile).
export async function notifyOwner(event, booking, profile) {
  try {
    const message = ownerAlert(event, booking, profile, { site: SITE });
    await notify(profile?.businessId || booking.businessId, "business", { kind: "appointment", title: message.subject, body: pushText(message.sms), link: "/m/business/appointments" });
    return await both(profile, { email: profile?.email, phone: profile?.phone, message, audience: "owner" });
  } catch (error) {
    console.warn(JSON.stringify({ event: "business.notify.owner.failed", kind: event, error: String(error?.message || error).slice(0, 200) }));
    return [];
  }
}
