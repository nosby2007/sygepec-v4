"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { nearCookie } from "@/lib/geo";

// "Near me": asks the phone for its position once, keeps it on this device only (cookie
// ib_near, rounded to about 1 km, for a day) and lists the nearest businesses first.
export default function NearMe({ active }) {
  const router = useRouter();
  const [state, setState] = useState({});
  const set = (value, maxAge) => {
    document.cookie = `ib_near=${value}; path=/; max-age=${maxAge}; samesite=lax`;
    router.refresh();
  };
  const locate = () => {
    if (!navigator.geolocation) return setState({ error: "Your device cannot share its location here." });
    setState({ busy: true });
    navigator.geolocation.getCurrentPosition(
      (p) => { setState({}); set(nearCookie({ lat: p.coords.latitude, lng: p.coords.longitude }), 86400); },
      (e) => setState({ error: e.code === 1 ? "Location is off for InnovaBook. Allow it in your phone's settings to sort by distance." : "We could not find your location. Try again outside or later." }),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  };
  return (
    <div className="m-near">
      {active
        ? <button type="button" className="m-chip" aria-pressed="true" onClick={() => set("", 0)}><Icon name="target" size={15} /> Nearest first · Off</button>
        : <button type="button" className="m-chip" aria-pressed="false" disabled={state.busy} onClick={locate}><Icon name="target" size={15} /> {state.busy ? "Finding you…" : "Near me"}</button>}
      {state.error && <p className="m-sub" role="alert" style={{ margin: "6px 0 0", fontSize: 13 }}>{state.error}</p>}
    </div>
  );
}
