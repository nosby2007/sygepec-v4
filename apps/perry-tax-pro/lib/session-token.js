import { EncryptJWT, jwtDecrypt } from "jose";
import { SERVER_IDLE_MS } from "@/lib/idle";
import { APP_MODES } from "@/lib/app-mode";

// The encrypted session cookie, shared by lib/auth.js (pages and routes) and proxy.js
// (which slides the idle timer and refreshes the Firebase token on every request).

// Firebase Hosting forwards only the reserved __session cookie to rewrites.
export const COOKIE = "__session";

const MAX_AGE_S = 60 * 60 * 24 * 7;
// Inside the native apps (named in the user agent, lib/app-mode.js) a session stays open
// like other phone apps: up to 30 days without use instead of 22 minutes. The app's own
// lock (fingerprint / Face ID, components/mobile/NativeFeatures.js) guards each opening.
const APP_DAYS = 30;
const APP_MAX_AGE_S = 60 * 60 * 24 * APP_DAYS;
export const APP_IDLE_MS = APP_MAX_AGE_S * 1000;

function sessionKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return new TextEncoder().encode(secret.slice(0, 32));
}

// native: the request comes from one of the native apps.
export async function sealSession(payload, native = false) {
  return new EncryptJWT(payload)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(native ? `${APP_DAYS}d` : "7d")
    .encrypt(sessionKey());
}

export async function openSession(token) {
  if (!token) return null;
  try {
    return (await jwtDecrypt(token, sessionKey())).payload;
  } catch {
    return null;
  }
}

// Lax, not Strict: a Strict cookie is withheld when the visit starts on another site
// (Stripe returning after payment, a link in a reminder email or text), which looked
// exactly like being signed out. Every request that changes data separately checks
// that it came from this site (lib/security mutationGuard).
export const cookieOptions = (native = false) => ({
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  maxAge: native ? APP_MAX_AGE_S : MAX_AGE_S,
  secure: process.env.NODE_ENV === "production",
});

// The native app this browser is (lib/app-mode.js), kept across sign-in and sign-out.
export const appMarker = (session) => (APP_MODES.includes(session?.app) ? { app: session.app } : null);

// A password sign-in that still owes its second step ("verify" or "setup"). Preparer
// sessions from before two-step sign-in existed carry no flag and must pass it too.
export const mfaPending = (session) => (session?.mfa ? session.mfa !== "ok" : session?.role === "PREPARER" || session?.role === "SUPPORT");

export const idleExpired = (session, nowMs = Date.now(), native = false) =>
  Number.isFinite(session?.lastSeen) && nowMs - session.lastSeen > (native ? APP_IDLE_MS : SERVER_IDLE_MS);

// A password reset sets taxUsers.sessionsValidAfter: sessions whose password was proven
// before it no longer open. Sessions sealed before authAt existed count as old.
export function sessionRevoked(session, profile) {
  const after = Number(profile?.sessionsValidAfter || 0);
  return after > 0 && Number(session?.authAt || 0) < after;
}
