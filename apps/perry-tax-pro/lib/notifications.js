import "server-only";
import { mailerConfigured, sendEmail } from "@/lib/mailer";
import { sendConsentedSms } from "@/lib/sms-consent";
import { emailHtml } from "@/lib/business-notify-shared";

// Messages the app sends to clients on its own. Every message points to the portal
// rather than carrying tax details, since email and text are not private channels.
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";
const FROM = "InnovaCare Tax";
const first = (name) => String(name || "").trim().split(/\s+/)[0] || "there";

const TAX_STAGES = {
  IN_REVIEW: ["Your return is being prepared", "Your preparer has started working on your return. We will let you know if anything else is needed."],
  READY_TO_SIGN: ["Your return is ready to review and sign", "Your return is ready. Please log in to review it and sign Form 8879 so we can e-file."],
  FILED: ["Your return was submitted", "Your preparer recorded your return as submitted through their e-file software. We will let you know when the IRS acknowledgement is recorded."],
  ACCEPTED: ["The IRS accepted your return", "Good news: your preparer recorded the IRS acceptance of your return. You can download your copies from your portal."],
};

const BUSINESS_STAGES = {
  AWAITING_SIGNATURE: ["Your business return is ready to sign", "Your business return is ready. Please log in to review it; your preparer will send the signature form."],
  TRANSMITTED: ["Your business return was e-filed", "Your business return has been sent to the IRS. We will let you know when it is accepted."],
  ACCEPTED: ["The IRS accepted your business return", "The IRS accepted your business return. Copies are in your workspace."],
  REJECTED: ["Your business return needs attention", "The IRS sent your business return back. Your preparer is reviewing it and will contact you."],
};

export async function emailClient({ to, name, subject, text, link = "/portal" }) {
  if (!mailerConfigured() || !to) return false;
  const html = emailHtml({
    business: "InnovaCare Tax", heading: subject, greeting: `Hi ${first(name)},`, line: text,
    button: { label: "Open my portal", url: `${SITE}${link}` },
    note: "For your privacy, tax details are only shown after you log in.",
    footer: "platform", brand: "InnovaCare Tax", tagline: "Tax preparation and filing, with a preparer who knows you.",
  });
  await sendEmail({ to, subject, fromName: FROM, text: `Hi ${first(name)},\n\n${text}\n\nLog in: ${SITE}${link}\n\nInnovaCare Tax`, html });
  return true;
}

// Only to clients who agreed to texts (scope "tax", lib/sms-consent.js); otherwise false.
export async function textClient({ to, text }) {
  if (!to) return false;
  return sendConsentedSms({ to, scope: "tax", body: `InnovaCare Tax: ${text} Reply STOP to opt out.` }).then(() => true, () => false);
}

// r is the return as the screens see it (lib/data returnDto).
export async function notifyStatusChange(r, status) {
  const stage = TAX_STAGES[status];
  if (!stage) return false;
  return emailClient({ to: r.client_email, name: r.client_name, subject: stage[0], text: stage[1] });
}

export async function notifyBusinessReturn(record, status) {
  const stage = BUSINESS_STAGES[status];
  if (!stage || !record?.user?.email) return false;
  return emailClient({ to: record.user.email, name: record.user.name, subject: stage[0], text: stage[1], link: "/portal/business" });
}
