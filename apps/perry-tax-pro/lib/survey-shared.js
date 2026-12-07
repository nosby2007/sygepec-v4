// In-app survey about InnovaBook itself, for clients and for businesses. Shared by the
// browser (questions) and the server (checks, timing, results). No network here.
//
// A short survey: "would you recommend us" from 0 to 10 (NPS), how easy the app is
// (1–5), what they use most, and a free comment. It is offered once the account has used
// the app for a week, then at most every 4 months, and not again for a month when
// dismissed. Anyone can also open it from Settings / Profile at any time.

export const SURVEY_APPS = ["client", "business"];
const DAY = 86_400_000;
export const SURVEY_TIMING = { firstAfterDays: 7, againAfterDays: 120, afterDismissDays: 30, reviewAfterDays: 14, reviewAgainDays: 120 };

export const SURVEY = {
  client: {
    name: "InnovaBook",
    uses: ["Finding businesses", "Booking", "Reminders", "Deposits and payments", "My taxes"],
  },
  business: {
    name: "InnovaBook Business",
    uses: ["Calendar and bookings", "Clients", "Getting paid", "Taxes and books", "Marketing and reviews"],
  },
};

export const commentPrompt = (score) => (score >= 9 ? "What do you like most?" : score >= 7 ? "What would make it a 10?" : "What should we fix or add first?");

const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// Checks one answer. Returns { errors, answer }.
export function parseSurvey(input = {}, app) {
  const errors = [];
  if (!SURVEY_APPS.includes(app)) errors.push("Unknown app.");
  const score = Number(input.score);
  if (!Number.isInteger(score) || score < 0 || score > 10) errors.push("Choose a score from 0 to 10.");
  const ease = input.ease == null || input.ease === "" ? null : Number(input.ease);
  if (ease !== null && (!Number.isInteger(ease) || ease < 1 || ease > 5)) errors.push("Choose how easy the app is from 1 to 5.");
  const allowed = SURVEY[app]?.uses || [];
  const uses = [...new Set((Array.isArray(input.uses) ? input.uses : []).filter((u) => allowed.includes(u)))];
  return {
    errors,
    answer: {
      app, score, ease, uses,
      comment: clean(input.comment, 1000),
      platform: ["android", "ios", "web"].includes(input.platform) ? input.platform : "web",
      appVersion: clean(input.appVersion, 20) || null,
      trigger: input.trigger === "settings" ? "settings" : "prompt",
    },
  };
}

const ms = (iso) => (iso ? Date.parse(iso) || 0 : 0);

// Should the survey pop up now? state = appSurveyState/{uid}.{app}.
export function shouldAsk(state, nowMs = Date.now()) {
  const t = SURVEY_TIMING;
  if (!state?.firstSeenAt || nowMs - ms(state.firstSeenAt) < t.firstAfterDays * DAY) return false;
  if (state.answeredAt && nowMs - ms(state.answeredAt) < t.againAfterDays * DAY) return false;
  if (state.dismissedAt && nowMs - ms(state.dismissedAt) < t.afterDismissDays * DAY) return false;
  return true;
}

// May the app ask the store for a rating now? Never on a day the survey was shown or
// answered (store rules forbid asking for a rating after asking for an opinion), and the
// stores themselves cap how often the window really appears.
export function reviewReady(state, nowMs = Date.now()) {
  const t = SURVEY_TIMING;
  if (!state?.firstSeenAt || nowMs - ms(state.firstSeenAt) < t.reviewAfterDays * DAY) return false;
  if (state.reviewAskedAt && nowMs - ms(state.reviewAskedAt) < t.reviewAgainDays * DAY) return false;
  const lastSurvey = Math.max(ms(state.answeredAt), ms(state.dismissedAt), ms(state.shownAt));
  return nowMs - lastSurvey >= DAY;
}

// Net Promoter Score: % of 9–10 minus % of 0–6, from -100 to 100 (null without answers).
export function npsOf(rows) {
  if (!rows.length) return null;
  const promoters = rows.filter((r) => r.score >= 9).length;
  const detractors = rows.filter((r) => r.score <= 6).length;
  return Math.round(((promoters - detractors) / rows.length) * 100);
}

export function surveySummary(rows) {
  const eases = rows.filter((r) => r.ease);
  const uses = {};
  for (const r of rows) for (const u of r.uses || []) uses[u] = (uses[u] || 0) + 1;
  return {
    count: rows.length,
    nps: npsOf(rows),
    promoters: rows.filter((r) => r.score >= 9).length,
    passives: rows.filter((r) => r.score >= 7 && r.score <= 8).length,
    detractors: rows.filter((r) => r.score <= 6).length,
    ease: eases.length ? Math.round((eases.reduce((s, r) => s + r.ease, 0) / eases.length) * 10) / 10 : null,
    uses: Object.entries(uses).sort((a, b) => b[1] - a[1]),
  };
}

// Store pages, for the "Rate us" row (opened by the person, so allowed at any time).
export const STORE_IDS = { client: "com.innovabook.app", business: "com.innovabook.business" };
export function storeLink(app, platform, iosIds = {}) {
  if (platform === "ios") return iosIds[app] ? `https://apps.apple.com/app/id${iosIds[app]}?action=write-review` : null;
  return STORE_IDS[app] ? `https://play.google.com/store/apps/details?id=${STORE_IDS[app]}` : null;
}
