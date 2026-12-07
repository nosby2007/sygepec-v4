import "server-only";
import crypto from "node:crypto";
import { getDocument, queryCollection, setDocument, TAX_TENANT } from "@/lib/firebase";
import { serviceToken } from "@/lib/service-identity";
import { appMode } from "@/lib/auth";
import { parseSurvey, reviewReady, shouldAsk, storeLink, surveySummary, SURVEY_APPS } from "@/lib/survey-shared";

// Survey answers and timing, both server-only (written with the service identity):
//
//   appSurveys/{id}        one answer: uid, app, score 0–10, ease 1–5, uses, comment…
//   appSurveyState/{uid}   per app: firstSeenAt, shownAt, answeredAt, dismissedAt, reviewAskedAt
//
// Store ratings stay off until the apps are in the stores: set STORE_REVIEW=on on Cloud
// Run then (and STORE_IOS_ID_CLIENT / STORE_IOS_ID_BUSINESS once Apple gives the ids).
const DAY = 86_400_000;
const strip = ({ id: _i, createTime: _c, updateTime: _u, ...data }) => data;
const iosIds = () => ({ client: process.env.STORE_IOS_ID_CLIENT || "", business: process.env.STORE_IOS_ID_BUSINESS || "" });
export const storeReviewOn = () => process.env.STORE_REVIEW === "on";

// Which survey this account gets: the app it is using, or on the website its account type.
export async function surveyApp(session) {
  const mode = await appMode();
  if (SURVEY_APPS.includes(mode)) return mode;
  return session.accountType === "BUSINESS" ? "business" : "client";
}

async function loadState(uid, token) {
  const doc = await getDocument(`appSurveyState/${uid}`, token).catch(() => null);
  return doc ? strip(doc) : { tenantId: TAX_TENANT, uid };
}
async function saveState(uid, app, patch, token, current) {
  const state = current || await loadState(uid, token);
  const next = { ...state, tenantId: TAX_TENANT, uid, [app]: { ...(state[app] || {}), ...patch } };
  await setDocument(`appSurveyState/${uid}`, next, token);
  return next;
}

// What the app should do now: pop up the survey, ask the store for a rating, or nothing.
// The first visit only starts the clock.
export async function surveyStatus(session, app, { platform = "web", nowMs = Date.now() } = {}) {
  const token = await serviceToken();
  let state = await loadState(session.uid, token);
  const mine = state[app] || {};
  const now = new Date(nowMs).toISOString();
  if (!mine.firstSeenAt) {
    await saveState(session.uid, app, { firstSeenAt: now }, token, state);
    return { app, ask: false, storeReview: false, rateUrl: rateUrl(app, platform) };
  }
  // Once a day at most: closing the app without answering doesn't bring it back right away.
  const ask = shouldAsk(mine, nowMs) && (!mine.shownAt || nowMs - Date.parse(mine.shownAt) >= DAY);
  const storeReview = !ask && storeReviewOn() && platform !== "web" && reviewReady(mine, nowMs);
  if (ask) state = await saveState(session.uid, app, { shownAt: now }, token, state);
  return { app, ask, storeReview, rateUrl: rateUrl(app, platform) };
}

function rateUrl(app, platform) {
  return storeReviewOn() && platform !== "web" ? storeLink(app, platform, iosIds()) : null;
}

export async function saveSurvey(session, app, input) {
  const { answer, errors } = parseSurvey(input, app);
  if (errors.length) throw Object.assign(new Error(errors.join(" ")), { status: 400 });
  const token = await serviceToken();
  const now = new Date().toISOString();
  await setDocument(`appSurveys/${crypto.randomUUID()}`, {
    tenantId: TAX_TENANT, uid: session.uid, name: session.name || "", email: session.email || "",
    accountType: session.accountType, ...answer, createdAt: now,
  }, token, { createOnly: true });
  await saveState(session.uid, app, { answeredAt: now }, token);
  return { app };
}

export async function dismissSurvey(session, app) {
  await saveState(session.uid, app, { dismissedAt: new Date().toISOString() }, await serviceToken());
}

export async function reviewAsked(session, app) {
  await saveState(session.uid, app, { reviewAskedAt: new Date().toISOString() }, await serviceToken());
}

// For staff: every answer, newest first, with a summary per app.
export async function surveyResults({ days = 365 } = {}) {
  const since = new Date(Date.now() - days * DAY).toISOString();
  const rows = (await queryCollection("appSurveys", await serviceToken(), { filters: [["tenantId", "EQUAL", TAX_TENANT]], limit: 5000 }))
    .filter((r) => r.createdAt >= since)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    rows,
    all: surveySummary(rows),
    byApp: Object.fromEntries(SURVEY_APPS.map((a) => [a, surveySummary(rows.filter((r) => r.app === a))])),
  };
}
