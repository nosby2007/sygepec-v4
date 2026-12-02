import "server-only";
import { mailerConfigured, sendEmail } from "@/lib/mailer";
import { sendSms, toE164, twilioSmsConfigured } from "@/lib/twilio";
import { customerMessage, ownerAlert } from "@/lib/business-notify-shared";

// Messages sent on behalf of a business, branded with its name (never "InnovaCare Tax"),
// with replies going to the business's own email. Each channel stays off until its
// provider is configured. A notification must never break or undo a booking, so every
// function here swallows provider errors and reports which channels went out.
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";

export async function emailForBusiness(profile, { to, subject, text, unsubscribeUrl, oneClickUrl }) {
  if (!mailerConfigured() || !to) return false;
  return sendEmail({ to, subject, text, unsubscribeUrl, oneClickUrl, replyTo: profile?.email || undefined, fromName: profile?.name }).then(() => true, () => false);
}

export async function textForBusiness(profile, { to, body }) {
  const number = toE164(to);
  if (!twilioSmsConfigured() || !number) return false;
  // Keep the opt-out footer whole: trim the message itself if it is too long.
  const footer = " Reply STOP to opt out.";
  const main = String(body).replace(/\s*Reply STOP to opt out\.?\s*$/i, "");
  const text = `${main.length + footer.length > 600 ? `${main.slice(0, 597 - footer.length)}…` : main}${footer}`;
  return sendSms({ to: number, body: text }).then(() => true, () => false);
}

async function both(profile, { email, phone, message }) {
  const sent = [];
  if (await emailForBusiness(profile, { to: email, subject: message.subject, text: message.text })) sent.push("email");
  if (await textForBusiness(profile, { to: phone, body: message.sms })) sent.push("text");
  return sent;
}

// The customer hears about their booking. booking is the stored record.
export async function notifyCustomer(kind, booking, profile, { manageUrl } = {}) {
  try {
    const message = customerMessage(kind, booking, profile, { manageUrl, site: SITE });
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
    return await both(profile, { email: profile?.email, phone: profile?.phone, message });
  } catch (error) {
    console.warn(JSON.stringify({ event: "business.notify.owner.failed", kind: event, error: String(error?.message || error).slice(0, 200) }));
    return [];
  }
}
