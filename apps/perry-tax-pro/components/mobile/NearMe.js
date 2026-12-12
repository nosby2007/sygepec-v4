"use client";
import Icon from "@/components/Icon";
import { useLocate } from "@/components/near-choice";

// "Near me": asks the phone for its position once and lists the nearest businesses first.
// ExploreList keeps the position on this device, rounded to about 1 km, for a day.
export default function NearMe({ active, onChange }) {
  const { busy, error, locate } = useLocate(onChange, "Location is off for InnovaBook. Allow it in your phone's settings to sort by distance.");
  return (
    <div className="m-near">
      {active
        ? <button type="button" className="m-chip" aria-pressed="true" onClick={() => onChange(null)}><Icon name="target" size={15} /> Nearest first · Off</button>
        : <button type="button" className="m-chip" aria-pressed="false" disabled={busy} onClick={locate}><Icon name="target" size={15} /> {busy ? "Finding you…" : "Near me"}</button>}
      {error && <p className="m-sub" role="alert" style={{ margin: "6px 0 0", fontSize: 13 }}>{error}</p>}
    </div>
  );
}