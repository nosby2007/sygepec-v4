import "server-only";
import crypto from "node:crypto";
import { getDocument, setDocument, TAX_TENANT } from "@/lib/firebase";
import { serviceToken } from "@/lib/service-identity";
import { maskPhone, sendSms, toE164, twilioSmsConfigured } from "@/lib/twilio";
import { safeId } from "@/lib/security";

// Who agreed to get texts, from whom. US carriers (A2P 10DLC) require a recorded opt-in
// before any automated text, so every text the app sends goes through sendConsentedSms().
//
//   smsConsents/{hash}_{scope}   server-only (written and read with the server identity).
//     scope "tax"          InnovaCare Tax: return status, documents, appointments
//     scope "biz_<uid>"    one business's messages to its customers (bookings, reminders)
//     scope "owner_<uid>"  booking alerts to the business owner's own phone
//   The number is stored hashed, with its last 4 digits for support. STOP replies are
//   handled by the Twilio Messaging Service, which then refuses further texts on its own.
//
// The one exception is a code someone asks for themselves (directory claim), sent with
// sendSms() directly.

export class SmsConsentError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.status = status;
  }
}

export const SMS_DISCLOSURE = "Msg & data rates may apply. Message frequency varies. Reply STOP to opt out, HELP for help.";

export function smsScopeValid(scope) {
  const s = String(scope || "");
  if (s === "tax") return true;
  const m = /^(biz|owner)_(.+)$/.exec(s);
  return Boolean(m && safeId(m[2]) === m[2]);
}

const consentPath = (e164, scope) => `smsConsents/${crypto.createHash("sha256").update(`sms-consent:${e164}`).digest("hex").slice(0, 40)}_${scope}`;

// Records an opt-in (granted true) or an opt-out for one number and scope. Returns false when
// the number or scope is not usable, so callers can ignore an empty phone field.
export async function setSmsConsent(phone, scope, granted, { source, by = null } = {}, nowMs = Date.now()) {
  const e164 = toE164(phone || "");
  if (!e164 || !smsScopeValid(scope)) return false;
  await setDocument(consentPath(e164, scope), {
    tenantId: TAX_TENANT, scope, granted: granted === true, phoneLast4: e164.slice(-4),
    source: String(source || "unknown").slice(0, 60), by: by ? String(by).slice(0, 128) : null, at: new Date(nowMs).toISOString(),
  }, await serviceToken());
  return true;
}

// Fails closed: no record, or the record cannot be read, means no text.
export async function hasSmsConsent(phone, scope) {
  const e164 = toE164(phone || "");
  if (!e164 || !smsScopeValid(scope)) return false;
  try {
    const doc = await getDocument(consentPath(e164, scope), await serviceToken());
    return doc?.granted === true && doc.tenantId === TAX_TENANT;
  } catch {
    return false;
  }
}

// Sends a text only to a number that opted in for this scope. Throws SmsConsentError when it
// can't (not set up, bad number, no consent); provider errors pass through.
export async function sendConsentedSms({ to, body, scope }) {
  if (!twilioSmsConfigured()) throw new SmsConsentError("Text messaging is not set up yet.");
  const e164 = toE164(to || "");
  if (!e164) throw new SmsConsentError("There is no valid mobile number.", 400);
  if (!await hasSmsConsent(e164, scope)) throw new SmsConsentError("This person hasn't agreed to receive text messages. Use email, or copy the message and send it yourself.");
  await sendSms({ to: e164, body });
  return { to: maskPhone(e164) };
}
