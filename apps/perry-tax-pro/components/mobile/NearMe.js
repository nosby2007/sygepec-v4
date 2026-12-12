"use client";
import { useState } from "react";
import Icon from "@/components/Icon";

// "Near me": asks the phone for its position once and lists the nearest businesses first.
// ExploreList keeps the position on this device, rounded to about 1 km, for a day.
export default function NearMe({ active, onChange }) {
  const [state, setState] = useState({});
  const locate = () => {
    if (!navigator.geolocation) return setState({ error: "Your device cannot share its location here." });
    setState({ busy: true });
    navigator.geolocation.getCurrentPosition(
      (p) => { setState({}); onChange({ lat: p.coords.latitude, lng: p.coords.longitude }); },
      (e) => setState({ error: e.code === 1 ? "Location is off for InnovaBook. Allow it in your phone's settings to sort by distance." : "We could not find your location. Try again outside or later." }),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  };
  return (
    <div className="m-near">
      {active
        ? <button type="button" className="m-chip" aria-pressed="true" onClick={() => onChange(null)}><Icon name="target" size={15} /> Nearest first · Off</button>
        : <button type="button" className="m-chip" aria-pressed="false" disabled={state.busy} onClick={locate}><Icon name="target" size={15} /> {state.busy ? "Finding you…" : "Near me"}</button>}
      {state.error && <p className="m-sub" role="alert" style={{ margin: "6px 0 0", fontSize: 13 }}>{state.error}</p>}
    </div>
  );
}
