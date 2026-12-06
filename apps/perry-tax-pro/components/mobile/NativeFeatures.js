"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";
import { isNativeApp } from "@/components/mobile/native";

// Native features of the InnovaBook apps, mounted on every page (it does nothing in a
// phone browser):
// - push notifications: once signed in, the app asks permission and registers the
//   phone's token (POST /api/push); tapping a notification opens the page it names;
// - app lock: when the owner turns it on (LockToggle), the app asks for the fingerprint,
//   face or phone PIN on start and after a minute in the background.
const LOCK_KEY = "ib.lock";
const PUSH_KEY = "ib.pushToken";
const AWAY_MS = 60_000;
const plugins = () => window.Capacitor?.Plugins || {};
// Screens where nobody is signed in yet: no permission prompt there.
const SIGNED_OUT = /^\/m\/?$|^\/m\/(login|register|switch|discover)\b|^\/(login|register|forgot-password)\b/;

export const lockEnabled = () => typeof window !== "undefined" && window.localStorage.getItem(LOCK_KEY) === "1";

export async function biometricCheck() {
  try {
    const r = await plugins().BiometricAuthNative?.checkBiometry();
    return Boolean(r && (r.isAvailable || r.deviceIsSecure));
  } catch {
    return false;
  }
}

export async function unlock(reason = "Unlock InnovaBook") {
  const auth = plugins().BiometricAuthNative;
  if (!auth) return true;
  try {
    await auth.internalAuthenticate({ reason, androidTitle: reason, cancelTitle: "Cancel", allowDeviceCredential: true, androidConfirmationRequired: false });
    return true;
  } catch {
    return false;
  }
}

// The stored token is forgotten on sign-out, so the next account on this phone doesn't
// get the previous one's notifications.
export async function forgetPushToken() {
  const token = typeof window !== "undefined" && window.localStorage.getItem(PUSH_KEY);
  if (!token) return;
  await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => null);
  window.localStorage.removeItem(PUSH_KEY);
}

async function registerPush() {
  const push = plugins().PushNotifications;
  if (!push) return;
  let perm = await push.checkPermissions();
  if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") perm = await push.requestPermissions();
  if (perm.receive !== "granted") return;
  await push.createChannel?.({ id: "default", name: "Bookings and payments", importance: 4, visibility: 1, sound: "default" }).catch(() => null);
  await push.register();
}

export default function NativeFeatures() {
  const path = usePathname();
  const [locked, setLocked] = useState(false);
  const away = useRef(0);
  const started = useRef(false);

  const tryUnlock = useCallback(async () => {
    if (await unlock()) setLocked(false);
  }, []);
  const lockNow = useCallback(() => {
    setLocked(true);
    tryUnlock();
  }, [tryUnlock]);

  // Listeners and the first lock, once per app start.
  useEffect(() => {
    if (!isNativeApp() || started.current) return;
    started.current = true;
    const { PushNotifications: push, App: app } = plugins();
    push?.addListener("registration", ({ value }) => {
      fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: value, platform: window.Capacitor.getPlatform() }) })
        .then((res) => { if (res.ok) window.localStorage.setItem(PUSH_KEY, value); })
        .catch(() => null);
    });
    push?.addListener("pushNotificationActionPerformed", ({ notification }) => {
      const link = notification?.data?.link;
      if (typeof link === "string" && link.startsWith("/")) window.location.href = link;
    });
    app?.addListener("appStateChange", ({ isActive }) => {
      if (!isActive) away.current = Date.now();
      else if (lockEnabled() && away.current && Date.now() - away.current > AWAY_MS) lockNow();
    });
    if (lockEnabled()) setTimeout(lockNow, 0);
  }, [lockNow]);

  // Push: on the first signed-in screen of each app start.
  useEffect(() => {
    if (!isNativeApp() || SIGNED_OUT.test(path) || window.sessionStorage.getItem("ib.pushAsked")) return;
    window.sessionStorage.setItem("ib.pushAsked", "1");
    registerPush().catch(() => null);
  }, [path]);

  if (!locked) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="App locked" style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#0b1f3a", color: "#fff", display: "grid", placeItems: "center", padding: 32, textAlign: "center" }}>
      <div>
        <Icon name="lock" size={44} />
        <h2 style={{ margin: "16px 0 8px", fontSize: 24 }}>InnovaBook is locked</h2>
        <p style={{ opacity: 0.8, margin: "0 0 24px" }}>Use your fingerprint, face or phone PIN to open it.</p>
        <button type="button" className="m-btn teal" onClick={tryUnlock}>Unlock</button>
      </div>
    </div>
  );
}

// Settings switch for the app lock; shown only in the app on a phone that can do it.
export function LockToggle() {
  const [state, setState] = useState({ ready: false });
  useEffect(() => {
    if (!isNativeApp()) return;
    biometricCheck().then((ok) => setState({ ready: ok, on: lockEnabled() }));
  }, []);
  if (!state.ready) return null;
  const flip = async () => {
    // Turning it on or off needs the fingerprint too, so someone else can't change it.
    if (!(await unlock(state.on ? "Turn off app lock" : "Turn on app lock"))) return;
    if (state.on) window.localStorage.removeItem(LOCK_KEY);
    else window.localStorage.setItem(LOCK_KEY, "1");
    setState({ ready: true, on: !state.on });
  };
  return (
    <div className="m-list m-gap">
      <button type="button" className="m-row" onClick={flip} aria-pressed={state.on}>
        <div className="m-row-icon"><Icon name="lock" size={26} stroke={1.5} /></div>
        <div className="m-row-text"><b>Unlock with fingerprint or face</b><span>{state.on ? "On: the app asks each time you open it" : "Off: anyone holding your phone can open the app"}</span></div>
        <span className={`m-pill ${state.on ? "CONFIRMED" : ""}`}>{state.on ? "On" : "Off"}</span>
      </button>
    </div>
  );
}
