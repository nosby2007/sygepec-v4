import "server-only";
import { BusinessError, resolveBusiness } from "@/lib/business-booking";
import { publicFeedback } from "@/lib/business-growth";
import { cleanReport, reasonLabel } from "@/lib/content-safety";

// A client reports a business page or a review. It becomes a support ticket that our team
// handles from Admin › Support (we act within 24 hours: remove the review, unpublish the
// business), and the team is told by email.
export async function reportContent(session, input) {
  let report;
  try {
    report = cleanReport(input);
  } catch (error) {
    throw new BusinessError(error.message);
  }
  const profile = await resolveBusiness(String(input?.slug || "")).catch(() => null);
  if (!profile || profile.businessId !== report.businessId) throw new BusinessError("This business could not be found.", 404);
  let review = null;
  if (report.reviewId) {
    review = (await publicFeedback(report.businessId)).find((r) => r.id === report.reviewId);
    if (!review) throw new BusinessError("This review could not be found.", 404);
  }
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";
  const what = review ? `review on ${profile.name}` : `business ${profile.name}`;
  const subject = `Report: ${reasonLabel(report.reason)} (${what})`.slice(0, 150);
  const body = [
    `${session.name || "A client"} reported a ${review ? "review" : "business page"} in the InnovaBook app.`,
    `Reason: ${reasonLabel(report.reason)}`,
    report.details ? `Details: ${report.details}` : "",
    `Business: ${profile.name} (${profile.businessId}) ${site}/business/${profile.slug}`,
    review ? `Review ${review.id} by ${review.displayName}, ${review.rating}/5: "${review.comment || ""}"` : "",
  ].filter(Boolean).join("\n")
    + "\n\nAct within 24 hours: remove the review (unfeature it) or unpublish the business if it breaks our terms.";
  const { createCustomerTicket } = await import("@/lib/support-tickets");
  const made = await createCustomerTicket(session, { category: "BUSINESS", subject, body }, crypto.randomUUID());
  alertTeam(made.id, subject, body).catch(() => null);
  return { ticketId: made.id };
}

async function alertTeam(ticketId, subject, body) {
  const [{ getSiteSettings }, { sendEmail, mailerConfigured }] = await Promise.all([import("@/lib/cms"), import("@/lib/mailer")]);
  const to = (process.env.SUPPORT_ALERT_EMAIL || (await getSiteSettings())?.email || "").trim();
  if (!to || !mailerConfigured()) return;
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";
  await sendEmail({ to, subject, text: `${body}\n\nTicket: ${site}/admin/support/tickets/${ticketId}` });
}
