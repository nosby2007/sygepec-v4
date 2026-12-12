"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import PlaceCards from "@/components/find/PlaceCards";
import { api } from "@/components/mobile/native";
import { browserLanguages, saveNear, savedNear, useLocate } from "@/components/near-choice";

// The /find list. The server renders it; once the person has asked for "Near me", this asks
// again with the position their browser keeps (the server page never receives it).
export default function FindResults({ initial, q, city }) {
  const [list, setList] = useState(initial);
  const [near, setNear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const latest = useRef(0);

  const load = useCallback(async () => {
    const at = savedNear();
    const turn = ++latest.current;
    setNear(Boolean(at));
    setFailed("");
    if (!at) return setList(initial);
    setBusy(true);
    try {
      const next = await api("/api/client/explore", { body: { country: "ALL", near: at, q, city, languages: browserLanguages(), find: true } });
      if (turn === latest.current) setList(next);
    } catch (e) {
      if (turn === latest.current) setFailed(e.message);
    } finally {
      if (turn === latest.current) setBusy(false);
    }
  }, [initial, q, city]);

  useEffect(() => {
    const start = setTimeout(() => { if (savedNear()) load(); }, 0);
    return () => clearTimeout(start);
  }, [load]);

  const pick = (point) => { saveNear(point); load(); };
  const { busy: finding, error, locate } = useLocate(pick, "Location is off for this site. Type your city instead.");
  const n = list.items.length;
  const what = [q && `“${q}”`, city && `in ${city}`].filter(Boolean).join(" ");

  return (
    <>
      <div className="find-head">
        <h2 aria-live="polite">{what ? `${n} result${n === 1 ? "" : "s"} for ${what}` : "All businesses"}</h2>
        <div className="find-tools">
          {what && <Link href="/find">Clear search</Link>}
          <button type="button" className={`plat-chip${near ? " on" : ""}`} aria-pressed={near} disabled={finding} onClick={() => (near ? pick(null) : locate())}>
            <Icon name={near ? "x" : "target"} size={16} /> {finding ? "Finding you…" : near ? "Nearest first" : "Near me"}
          </button>
        </div>
      </div>
      {(error || failed) && <p className="find-error" role="alert">{error || failed}</p>}
      <div aria-busy={busy} className={busy ? "find-busy" : undefined}>
        {n > 0 ? <PlaceCards items={list.items} /> : (
          <div className="card plat-empty">
            <Icon name="search" size={28} />
            <h3>No business matches yet</h3>
            <p className="muted">Try another word or a nearby town. Do you offer this service? <Link href="/business">List your business</Link>.</p>
          </div>
        )}
      </div>
    </>
  );
}
