import { createSession } from "@/lib/auth";
import { WRONG_APP, appAccountMismatch, appFromUserAgent } from "@/lib/app-mode";
import { indexCustomer } from "@/lib/support-customers";
import { createDocuments, deleteFirebaseAccount, signUpWithPassword, TAX_TENANT } from "@/lib/firebase";
import { cleanEmail, cleanText, mutationGuard, privateHeaders } from "@/lib/security";
import { breachCount } from "@/lib/breached-password";
import { passwordProblems } from "@/lib/password-policy";
import { setSmsConsent } from "@/lib/sms-consent";
import { clientIp, limitAttempts, RateLimitError } from "@/lib/rate-limit";

export async function POST(req) {
  const blocked = mutationGuard(req);
  if (blocked) return blocked;
  const body = await req.json().catch(() => ({}));
  const name = cleanText(body.name, 100);
  const email = cleanEmail(body.email);
  const phone = cleanText(body.phone, 30);
  const accountType = body.accountType === "BUSINESS" ? "BUSINESS" : "TAX";
  // The business app creates business accounts only, the client app client accounts only.
  const wrongApp = appAccountMismatch(appFromUserAgent(req.headers.get("user-agent")), { role: "CLIENT", accountType });
  if (wrongApp) return Response.json({ error: WRONG_APP[wrongApp], wrongApp }, { status: 403, headers: privateHeaders });
  if (!name || !email || typeof body.password !== "string" || body.password.length < 12)
    return Response.json({ error: "Name, valid email and a password of 12+ characters are required." }, { status: 400, headers: privateHeaders });
  try {
    await limitAttempts(clientIp(req), "register-ip", { limit: 10, seconds: 3600 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: error instanceof RateLimitError ? error.status : 503, headers: privateHeaders });
  }
  const problems = passwordProblems(body.password, { email, name });
  if (problems.length) return Response.json({ error: problems.join(" ") }, { status: 400, headers: privateHeaders });
  if ((await breachCount(body.password)) > 0) return Response.json({ error: "This password appears in known data breaches. Choose another one." }, { status: 400, headers: privateHeaders });
  let auth;
  try {
    auth = await signUpWithPassword(email, body.password, name);
    const now = new Date().toISOString();
    const taxYear = new Date().getUTCFullYear();
    const profile = { uid: auth.localId, name, email, phone: phone || null, role: "CLIENT", accountType, tenantId: TAX_TENANT, createdAt: now, updatedAt: now };
    const [first, ...rest] = name.split(" ");
    const returnId = `${auth.localId}_${taxYear}`;
    const documents = [{ path: `taxUsers/${auth.localId}`, data: profile }];
    if (accountType === "TAX") documents.push({
        path: `taxReturns/${returnId}`,
        data: {
          tenantId: TAX_TENANT,
          clientId: auth.localId,
          clientName: name,
          clientEmail: email,
          clientPhone: phone || null,
          preparerId: null,
          preparerName: null,
          signatureStatus: "NOT_REQUESTED",
          signatureMethod: "REMOTE",
          signatureRequestedAt: null,
          signedAt: null,
          submissionStatus: "NOT_READY",
          submissionReference: null,
          submissionNotes: null,
          submittedAt: null,
          acceptedAt: null,
          taxYear,
          status: "INTAKE",
          filingStatus: null,
          intake: { personal: { firstName: first, lastName: rest.join(" "), phone } },
          docCount: 0,
          createdAt: now,
          updatedAt: now,
        },
      });
    await createDocuments(documents, auth.idToken);
    // "Text me updates about my return" (tax accounts; business owners opt in from their profile).
    if (accountType === "TAX" && body.smsConsent === true && phone) await setSmsConsent(phone, "tax", true, { source: "register", by: auth.localId }).catch(() => null);
    // Findable by support right away. The daily job catches any miss, so this may fail quietly.
    await indexCustomer(auth.localId).catch(() => null);
    await createSession(auth, profile);
    return Response.json({ role: "CLIENT", accountType }, { headers: privateHeaders });
  } catch (error) {
    if (auth?.idToken) await deleteFirebaseAccount(auth.idToken).catch(() => null);
    const duplicate = String(error?.code || "").includes("EMAIL_EXISTS");
    return Response.json({ error: duplicate ? "An account with this email already exists." : "Account creation is temporarily unavailable." }, { status: duplicate ? 409 : 503, headers: privateHeaders });
  }
}
