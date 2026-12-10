import "server-only";
import { supportMember } from "@/lib/support-settings";
import { serviceToken } from "@/lib/service-identity";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDocument, refreshIdToken } from "@/lib/firebase";
import { APP_MODES, appFromUserAgent, appSignIn, iosAppFromUserAgent } from "@/lib/app-mode";
import { COOKIE, appMarker, cookieOptions, idleExpired, mfaPending, openSession, sealSession, sessionRevoked } from "@/lib/session-token";

// mfa: "ok", or "verify" / "setup" while the second sign-in step is still owed.
export async function createSession(firebaseAuth, profile, mfa = "ok") {
  const expiresAt = Date.now() + Number(firebaseAuth.expiresIn || 3600) * 1000;
  const before = await openSession((await cookies()).get(COOKIE)?.value);
  const token = await sealSession({
    ...appMarker(before),
    uid: firebaseAuth.localId || firebaseAuth.user_id,
    email: firebaseAuth.email || profile.email,
    name: profile.name,
    role: profile.role,
    accountType: profile.accountType || "TAX",
    idToken: firebaseAuth.idToken || firebaseAuth.id_token,
    refreshToken: firebaseAuth.refreshToken || firebaseAuth.refresh_token,
    expiresAt,
    lastSeen: Date.now(),
    // When the password was proven. Kept as is when the session is resealed, so a password
    // reset can end every session opened before it (see loadSession).
    authAt: Date.now(),
    mfa,
  }, await inNativeApp());
  (await cookies()).set(COOKIE, token, cookieOptions(await inNativeApp()));
}

// Native apps keep sessions longer (lib/session-token.js); decided by the user agent.
async function inNativeApp() {
  return Boolean(await nativeApp());
}

// Inside the native apps the cookie keeps only { app }, so the app look survives sign-out.
export async function destroySession() {
  const store = await cookies();
  const marker = appMarker(await openSession(store.get(COOKIE)?.value));
  if (marker) store.set(COOKIE, await sealSession(marker, await inNativeApp()), cookieOptions(await inNativeApp()));
  else store.delete(COOKIE);
}

// Records which native app this is (components/mobile/AppMark.js). "auto" keeps the
// current one, or "client" when none is known yet.
export async function setAppMode(mode) {
  const store = await cookies();
  const session = await openSession(store.get(COOKIE)?.value);
  // The app named in the user agent wins over what the page guessed.
  const app = (await nativeApp()) || (mode === "auto" ? session?.app || "client" : mode);
  if (!APP_MODES.includes(app) || session?.app === app) return;
  const { exp: _e, iat: _i, ...rest } = session || {};
  const native = await inNativeApp();
  const keep = rest.uid && !idleExpired(rest, Date.now(), native) ? rest : {};
  store.set(COOKIE, await sealSession({ ...keep, app }, native), cookieOptions(native));
}

async function decryptSession() {
  const session = await openSession((await cookies()).get(COOKIE)?.value);
  // proxy.js normally clears an idle session first; this covers requests it does not see.
  return session && !idleExpired(session, Date.now(), await inNativeApp()) ? session : null;
}

// The signed-in session as sealed, even while the second sign-in step is owed. Only the
// two-step pages and API may use it; everything else goes through getFirebaseSession.
export async function getPendingSession() {
  const session = await decryptSession();
  return session?.uid ? session : null;
}

export async function setMfaState(mfa) {
  const session = await decryptSession();
  if (!session) return;
  const { exp: _e, iat: _i, ...rest } = session;
  const native = await inNativeApp();
  (await cookies()).set(COOKIE, await sealSession({ ...rest, mfa, lastSeen: Date.now() }, native), cookieOptions(native));
}

// Support staff sign in like everyone else but never get an ordinary session: every existing
// page and API sees them as signed out. They reach only what getSupportSession() opens.
const APP_ROLES = ["CLIENT", "PREPARER"];
const SUPPORT_ACCOUNT_ROLES = ["PREPARER", "SUPPORT"];

export const getFirebaseSession = () => loadSession(APP_ROLES);

// Any staff account past two-step sign-in, with or without a support role. Only for telling
// "no permission" apart from "not signed in"; it opens nothing by itself.
export const getStaffAccount = () => loadSession(SUPPORT_ACCOUNT_ROLES);

// A preparer or support account that holds a support role and finished two-step sign-in.
export async function getSupportSession() {
  const session = await loadSession(SUPPORT_ACCOUNT_ROLES);
  if (!session) return null;
  const grant = await supportMember(session.uid).catch(() => null);
  return grant ? { ...session, supportRole: grant.role } : null;
}

// A block set by the general admin. A database outage must not sign everyone out, so a failed
// read counts as not blocked.
export async function accountBlocked(uid) {
  const block = await getDocument(`taxAccountBlocks/${uid}`, await serviceToken()).catch(() => null);
  return block?.tenantId === "perry-tax-pro";
}

async function loadSession(roles) {
  const session = await decryptSession();
  if (!session?.uid || !session?.refreshToken || mfaPending(session)) return null;
  try {
    let idToken = session.idToken;
    if (!idToken || Number(session.expiresAt || 0) < Date.now() + 60_000) {
      const refreshed = await refreshIdToken(session.refreshToken);
      idToken = refreshed.id_token;
    }
    // One retry, so a brief network or Firestore hiccup does not look like a sign-out.
    const profile = await getDocument(`taxUsers/${session.uid}`, idToken)
      .catch(() => getDocument(`taxUsers/${session.uid}`, idToken));
    if (!profile || profile.tenantId !== "perry-tax-pro" || !roles.includes(profile.role)) return null;
    // The second sign-in step was decided for the role held at sign-in. If the role has changed
    // since (a client made support staff), this session must not carry over: sign in again.
    if (session.role !== profile.role) return null;
    if (sessionRevoked(session, profile)) return null;
    if (await accountBlocked(session.uid)) return null;
    return {
      id: session.uid,
      uid: session.uid,
      email: profile.email || session.email,
      name: profile.name || session.name || "User",
      role: profile.role,
      accountType: profile.role === "CLIENT" && profile.accountType === "BUSINESS" ? "BUSINESS" : "TAX",
      idToken,
      refreshToken: session.refreshToken,
    };
  } catch {
    return null;
  }
}

export async function getSession() {
  const session = await getFirebaseSession();
  if (!session) return null;
  return { id: session.id, uid: session.uid, email: session.email, name: session.name, role: session.role, accountType: session.accountType };
}

// "client" or "business" inside the native apps, otherwise null (see lib/app-mode.js).
export async function appMode() {
  return (await nativeApp()) || appMarker(await openSession((await cookies()).get(COOKIE)?.value))?.app || null;
}

// The native app named in the user agent (new installs only), or null in a browser.
export async function nativeApp() {
  return appFromUserAgent((await headers()).get("user-agent"));
}

// True inside the iOS apps, where no plan is sold (see iosAppFromUserAgent).
export async function iosApp() {
  return iosAppFromUserAgent((await headers()).get("user-agent"));
}

// Inside the apps a missing session goes to the app's own sign-in screen.
export async function signInPath() {
  const mode = await appMode();
  return mode ? appSignIn(mode) : "/login";
}

export async function requireRole(role) {
  const s = await getFirebaseSession();
  if (!s) redirect(await signInPath());
  if (role && s.role !== role) redirect(s.role === "PREPARER" ? "/admin" : "/portal");
  return { id: s.id, uid: s.uid, email: s.email, name: s.name, role: s.role, accountType: s.accountType };
}

export function hasBusinessAccess(session) {
  return session?.role === "CLIENT" && session.accountType === "BUSINESS";
}

export async function requireBusinessClient() {
  const s = await getFirebaseSession();
  if (!s) redirect(await signInPath());
  if (!hasBusinessAccess(s)) redirect(s.role === "PREPARER" ? "/admin" : "/portal");
  return { id: s.id, uid: s.uid, email: s.email, name: s.name, role: s.role, accountType: s.accountType };
}

export async function requireTaxClient() {
  const s = await getFirebaseSession();
  if (!s) redirect(await signInPath());
  if (s.role !== "CLIENT") redirect("/admin");
  if (s.accountType === "BUSINESS") redirect("/portal/business");
  return { id: s.id, uid: s.uid, email: s.email, name: s.name, role: s.role, accountType: s.accountType };
}
