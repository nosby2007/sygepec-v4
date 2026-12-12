"use client";
import { useRef } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { saveNear, useLocate } from "@/components/near-choice";

// The search box of the home page and /find. A plain GET form: results are links that can
// be shared, and it works without JavaScript. "Near me" opens the results nearest first.
export default function SearchForm({ q = "", city = "", cities = [], near = true }) {
  const router = useRouter();
  const form = useRef(null);
  const openNearest = (point) => {
    saveNear(point);
    const typed = new FormData(form.current).get("q").trim();
    router.push(typed ? `/find?q=${encodeURIComponent(typed)}` : "/find");
  };
  const { busy, error, locate } = useLocate(openNearest, "Location is off for this site. Type your city instead.");
  return (
    <>
      <form ref={form} className="find-search" role="search" action="/find">
        <label className="find-field">
          <span>What</span>
          <input name="q" defaultValue={q} maxLength={60} placeholder="Braids, wound care, taxes…" />
        </label>
        <label className="find-field">
          <span>Where</span>
          <input name="city" defaultValue={city} maxLength={60} placeholder="City" list="find-cities" autoComplete="address-level2" />
        </label>
        <datalist id="find-cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
        <button className="btn btn-primary"><Icon name="search" size={18} /> Search</button>
      </form>
      {near && (
        <div className="find-near">
          <button type="button" onClick={locate} disabled={busy}><Icon name="target" size={16} /> {busy ? "Finding you…" : "Show what is near me"}</button>
          {error && <span role="alert">{error}</span>}
        </div>
      )}
    </>
  );
}
