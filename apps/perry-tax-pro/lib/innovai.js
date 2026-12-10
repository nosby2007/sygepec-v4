import "server-only";
import { getDocument, setDocument, TAX_TENANT } from "@/lib/firebase";
import { serviceToken } from "@/lib/service-identity";
import { BusinessError, bookingSettingsOf, listBizLocks, publicAvailability, publicServices, publicStaff, resolveBusiness, throttle } from "@/lib/business-booking";
import { loadGrowth } from "@/lib/business-growth";
import { directoryEntries, rankingSignals } from "@/lib/directory";
import { profileEntry, scoreParts, searchEntries } from "@/lib/directory-shared";
import { readerProvider } from "@/lib/document-reading";
import {
  ASSISTANT_SCHEMA, COACH_SCHEMA, COACH_SYSTEM, CONCIERGE_SCHEMA, SUPPORT_CATEGORIES, assistantSystem, chatSubject, cleanAssistantAnswer, transcript, DAILY_LIMIT, MAX_MESSAGE, cleanCoachAnswer, cleanConciergeQuery, cleanHistory,
  coachFacts, coachTips, conciergeSystem, fittingServices, fittingSlots, sameCity,
} from "@/lib/innovai-shared";
import { formatInZone, zonedParts } from "@/lib/timezone";
import { CLIENT_HELP, HELP_TOPICS } from "@/lib/help-topics";
import { currencyOf } from "@/lib/regions";

// InnovAI runs on the same AI service as document reading (DOCUMENT_READER: Gemini on
// Vertex AI with the Cloud Run identity, or an OpenAI/Gemini key). Nothing is stored by
// the model provider on our side (OpenAI store:false); conversations are not saved.

const key = (name) => (process.env[name] || "").trim();
const PROJECT = () => key("GOOGLE_CLOUD_PROJECT") || key("NEXT_PUBLIC_FIREBASE_PROJECT_ID") || "sygepec-v4";
const LOCATION = () => key("VERTEX_LOCATION") || "global";
const GEMINI_MODEL = () => key("INNOVAI_MODEL") || key("GEMINI_MODEL") || "gemini-3.5-flash";

export const innovaiReady = () => Boolean(readerProvider());

const geminiSchema = ({ additionalProperties: _a, ...rest }) => ({
  ...rest,
  ...(rest.properties ? { properties: Object.fromEntries(Object.entries(rest.properties).map(([k, v]) => [k, v.type === "array" ? { ...v, items: geminiSchema(v.items) } : geminiSchema(v)])) } : {}),
});

const parse = (text) => {
  try {
    return JSON.parse(String(text || "").replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    return null;
  }
};

// One JSON answer from the model. turns: [{ role: "user"|"assistant", text }].
async function askModel({ system, turns, schema, temperature = 0.6 }) {
  const provider = readerProvider();
  if (!provider) throw new BusinessError("InnovAI is not switched on yet.", 503);
  let response;
  if (provider === "openai") {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${key("OPENAI_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: key("INNOVAI_OPENAI_MODEL") || key("OPENAI_MODEL") || "gpt-4.1-mini",
        instructions: system,
        input: turns.map((t) => ({ role: t.role, content: t.text })),
        text: { format: { type: "json_schema", name: "answer", strict: true, schema } },
        temperature,
        store: false,
      }),
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new BusinessError("InnovAI is busy. Please try again in a moment.", 502);
    return parse((data.output || []).flatMap((o) => o.content || []).find((c) => c.type === "output_text")?.text);
  }
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.text }] })),
    generationConfig: { responseMimeType: "application/json", responseSchema: geminiSchema(schema), temperature, maxOutputTokens: 2048 },
  });
  if (provider === "gemini") {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL())}:generateContent`, {
      method: "POST", headers: { "x-goog-api-key": key("GEMINI_API_KEY"), "Content-Type": "application/json" }, body, cache: "no-store",
    });
  } else {
    const host = LOCATION() === "global" ? "aiplatform.googleapis.com" : `${LOCATION()}-aiplatform.googleapis.com`;
    response = await fetch(`https://${host}/v1/projects/${PROJECT()}/locations/${LOCATION()}/publishers/google/models/${encodeURIComponent(GEMINI_MODEL())}:generateContent`, {
      method: "POST", headers: { Authorization: `Bearer ${await serviceToken()}`, "Content-Type": "application/json" }, body, cache: "no-store",
    });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("InnovAI model error", provider, response.status, data?.error?.status || "", String(data?.error?.message || "").slice(0, 300));
    throw new BusinessError("InnovAI is busy. Please try again in a moment.", 502);
  }
  return parse(data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join(""));
}

// A short burst limit in memory and a daily limit per person (aiUsage/{who}_{day},
// server-only; the service identity bypasses the rules).
async function allow(who) {
  if (!throttle(`ai:${who}`, 12, 10 * 60_000)) throw new BusinessError("That's a lot of questions at once. Give InnovAI a minute.", 429);
  const token = await serviceToken().catch(() => null);
  if (!token) return;
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const id = `aiUsage/${who.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 120)}_${day}`;
  const row = await getDocument(id, token).catch(() => null);
  const count = Number(row?.count) || 0;
  if (count >= DAILY_LIMIT) throw new BusinessError("You've reached today's InnovAI limit. It resets tomorrow.", 429);
  await setDocument(id, { tenantId: TAX_TENANT, count: count + 1, updatedAt: new Date().toISOString() }, token).catch(() => null);
}

const message = (text) => {
  const m = String(text ?? "").trim().slice(0, MAX_MESSAGE);
  if (m.length < 2) throw new BusinessError("Type a question for InnovAI.");
  return m;
};

// ---- Coach ----------------------------------------------------------------------------

// The owner's score, its parts and the tips, from the same data the directory uses.
export async function coachOverview(session) {
  const [g, signalsAll] = await Promise.all([loadGrowth(session), rankingSignals()]);
  const profile = g.profile;
  if (!profile) return { ready: innovaiReady(), profile: null, g };
  const entry = profileEntry({ ...profile, businessId: session.uid, publicBooking: profile.publicBooking === true && profile.status === "PUBLISHED" });
  const signals = signalsAll[`b_${session.uid}`] || {};
  const parts = scoreParts(entry, signals);
  const tips = coachTips(entry, signals);
  return { ready: innovaiReady(), profile, g, entry, signals, parts, score: parts.total, tips };
}

export async function coachReply(session, input) {
  const text = message(input?.message);
  await allow(`b_${session.uid}`);
  const o = await coachOverview(session);
  if (!o.profile) throw new BusinessError("Set up your business profile first, then InnovAI can coach you.", 409);
  const facts = coachFacts({
    profile: o.profile, services: o.g.services, staffCount: (o.g.staff || []).filter((s) => s.active).length,
    customers: o.g.customers, score: o.score, parts: o.parts, tips: o.tips, signals: o.signals,
  });
  const turns = [...cleanHistory(input?.history), { role: "user", text }];
  const answer = cleanCoachAnswer(await askModel({ system: `${COACH_SYSTEM}\n\nFACTS:\n${JSON.stringify(facts)}`, turns, schema: COACH_SCHEMA }));
  if (!answer) throw new BusinessError("InnovAI didn't find an answer. Try asking another way.", 502);
  return answer;
}

// ---- Concierge ------------------------------------------------------------------------

const hourIn = (tz) => (iso) => zonedParts(new Date(iso), tz).hour;

export async function concierge(who, input) {
  const text = message(input?.message);
  await allow(who);
  const today = zonedParts(new Date(), "America/New_York").date;
  const weekday = new Date().toLocaleDateString("en-US", { weekday: "long", timeZone: "America/New_York" });
  const q = cleanConciergeQuery(await askModel({ system: conciergeSystem(today, weekday), turns: [{ role: "user", text }], schema: CONCIERGE_SCHEMA, temperature: 0 }), today);
  if (q.note && !q.category && !q.words) return { query: q, reply: q.note, results: [] };
  return { query: q, ...(await openTimes(q)) };
}

// Places with open times for a cleaned query, and a one-line summary. Facts only.
export async function openTimes(q) {
  // Businesses that take bookings, in directory order, of the right type and place.
  const entries = (await directoryEntries()).filter((e) => e.kind === "business" && e.publicBooking);
  // The right type first, then any whose name or tagline matches the words.
  const typed = q.category ? searchEntries(entries, { category: q.category }) : [];
  const worded = q.words ? q.words.split(" ").flatMap((w) => searchEntries(entries, { q: w })) : [];
  let pool = [...new Map([...typed, ...worded].map((e) => [e.key, e])).values()];
  if (!q.category && !q.words) pool = entries;
  if (q.city) pool = pool.filter((e) => sameCity(q.city, e.city));

  const results = [];
  for (const e of pool.slice(0, 8)) {
    if (results.length >= 4) break;
    const slug = e.href.replace(/^\/business\//, "");
    const profile = await resolveBusiness(slug).catch(() => null);
    if (!profile?.publicBooking) continue;
    const services = fittingServices(await publicServices(profile.businessId).catch(() => []), q);
    const service = services[0];
    if (!service) continue;
    const staff = await publicStaff(profile.businessId).catch(() => []);
    const tz = bookingSettingsOf(profile).timeZone || "America/New_York";
    const from = q.date || zonedParts(new Date(), tz).date;
    const days = q.date ? 1 : 7;
    const fromMs = Date.parse(`${from}T00:00:00Z`) - 2 * 86_400_000;
    const locks = await listBizLocks(null, profile.businessId, fromMs, fromMs + (days + 4) * 86_400_000).catch(() => []);
    const avail = publicAvailability({ profile, service, staff, staffId: null, from, days, nowMs: Date.now(), locks });
    const slots = fittingSlots(avail, q, hourIn(tz));
    results.push({
      name: e.name, slug, city: e.city, score: e.score, logoPath: e.logoPath || null,
      service: { id: service.id, name: service.name, priceCents: service.priceCents, currency: currencyOf(profile), minutes: service.durationMinutes },
      slots: slots.map((s) => ({ start: s.start, label: formatInZone(s.start, tz, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) })),
    });
  }
  const withTimes = results.filter((r) => r.slots.length);
  const what = q.words || (q.category ? "that" : "your request");
  const when = q.date ? ` on ${new Date(`${q.date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" })}` : "";
  const reply = withTimes.length
    ? `Here ${withTimes.length === 1 ? "is a place" : `are ${withTimes.length} places`} with open times for ${what}${when}${q.timeOfDay !== "any" ? ` in the ${q.timeOfDay}` : ""}. Tap a time to book.`
    : results.length
      ? `I found ${results.length === 1 ? "a place" : "places"} for ${what}, but no open time${when}${q.timeOfDay !== "any" ? ` in the ${q.timeOfDay}` : ""}. Try another day.`
      : `I couldn't find a business on InnovaBook for ${what}${q.city ? ` in ${q.city}` : ""}${q.maxPriceCents ? ` under $${q.maxPriceCents / 100}` : ""} yet. Try fewer details.`;
  return { reply, results: [...withTimes, ...results.filter((r) => !r.slots.length)] };
}

// ---- The assistant (chat bubble) ------------------------------------------------------

const whoIs = (session) => (!session ? "visitor" : session.role === "CLIENT" && session.accountType === "BUSINESS" ? "business" : "client");

export async function assistant(session, ip, input) {
  const text = message(input?.message);
  await allow(session ? `a_${session.uid}` : `ip_${ip}`);
  const who = whoIs(session);
  const today = zonedParts(new Date(), "America/New_York").date;
  const weekday = new Date().toLocaleDateString("en-US", { weekday: "long", timeZone: "America/New_York" });
  let facts = null;
  if (who === "business") {
    const o = await coachOverview(session).catch(() => null);
    if (o?.profile) facts = coachFacts({ profile: o.profile, services: o.g.services, staffCount: (o.g.staff || []).filter((s) => s.active).length, customers: o.g.customers, score: o.score, parts: o.parts, tips: o.tips, signals: o.signals });
  }
  const system = assistantSystem({ who, helpTopics: HELP_TOPICS, clientHelp: CLIENT_HELP, facts, today, weekday });
  const turns = [...cleanHistory(input?.history), { role: "user", text }];
  const a = cleanAssistantAnswer(await askModel({ system, turns, schema: ASSISTANT_SCHEMA, temperature: 0.4 }), today);
  if (!a.reply && !a.drafts.length && a.action === "none") throw new BusinessError("InnovAI didn't find an answer. Try asking another way.", 502);
  if (a.action === "find" && (a.search.category || a.search.words)) {
    const found = await openTimes(a.search).catch(() => null);
    if (found) return { ...a, reply: found.reply, results: found.results, signedIn: Boolean(session) };
  }
  return { ...a, results: [], signedIn: Boolean(session) };
}

// A person from our team takes over: the chat becomes a support ticket (with the
// conversation so far) that the team answers from Admin › Support, and the reply shows in
// the bubble. Our team is told by email.
export async function handoff(session, input) {
  if (!session || session.role !== "CLIENT") throw new BusinessError("Sign in so our team can reply to you here.", 401);
  const turns = cleanHistory(input?.history);
  const category = SUPPORT_CATEGORIES.includes(input?.category) ? input.category : whoIs(session) === "business" ? "BUSINESS" : "ACCOUNT";
  const { createCustomerTicket } = await import("@/lib/support-tickets");
  const key = /^[A-Za-z0-9_-]{8,64}$/.test(input?.key || "") ? input.key : undefined;
  const body = `${transcript(turns) || "The customer asked to talk to a person."}\n\n— Sent from the InnovAI chat${input?.page ? ` on ${String(input.page).slice(0, 120)}` : ""}.`;
  const made = await createCustomerTicket(session, { category, subject: chatSubject(turns), body, idempotencyKey: key }, crypto.randomUUID());
  if (!made.replayed) alertTeam(made.id, session, turns).catch(() => null);
  return { ticketId: made.id };
}

async function alertTeam(ticketId, session, turns) {
  const [{ getSiteSettings }, { sendEmail, mailerConfigured }] = await Promise.all([import("@/lib/cms"), import("@/lib/mailer")]);
  const to = (process.env.SUPPORT_ALERT_EMAIL || (await getSiteSettings())?.email || "").trim();
  if (!to || !mailerConfigured()) return;
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";
  await sendEmail({
    to, subject: `Live chat waiting: ${chatSubject(turns).replace(/^Live chat: /, "")}`,
    text: `${session.name || "A customer"} asked to talk to a person in the InnovAI chat.\n\nReply here: ${site}/admin/support/tickets/${ticketId}\n\n${transcript(turns)}`,
  });
}