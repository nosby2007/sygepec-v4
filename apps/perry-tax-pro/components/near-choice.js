"use client";
import { useState } from "react";
import { nearCookie, parseNear } from "@/lib/geo";

// What Explore and the website search remember on this device, never on our servers:
//   ib_country  the chosen country, for a year
//   ib_near     "lat,lng" rounded to about 1 km, for a day
export function readCookie(name) {
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : "";
}
export const writeCookie = (name, value, maxAge) => {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; samesite=lax; secure`;
};
export const browserLanguages = () => (navigator.languages || [navigator.language]).join(",");
export const savedNear = () => parseNear(readCookie("ib_near"));
export const saveNear = (point) => writeCookie("ib_near", point ? nearCookie(point) : "", point ? 86400 : 0);

// Asks the device for its position once. `denied` is what to say when the person said no.
export function useLocate(onFound, denied) {
  const [state, setState] = useState({});
  const locate = () => {
    if (!navigator.geolocation) return setState({ error: "Your device cannot share its location here." });
    setState({ busy: true });
    navigator.geolocation.getCurrentPosition(
      (p) => { setState({}); onFound({ lat: p.coords.latitude, lng: p.coords.longitude }); },
      (e) => setState({ error: e.code === 1 ? denied : "We could not find your location. Try again outside or later." }),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  };
  return { ...state, locate };
}