"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import CountryPicker from "@/components/mobile/CountryPicker";
import NearMe from "@/components/mobile/NearMe";
import { initials } from "@/components/mobile/format";
import { api } from "@/components/mobile/native";
import { nearCookie, parseNear } from "@/lib/geo";
import { countryFromLanguages } from "@/lib/regions";

// Explore's country picker, "Near me" and list. Both choices stay on this device:
//   ib_country  the chosen country, for a year
//   ib_near     "lat,lng" rounded to about 1 km, for a day
// Firebase Hosting forwards only the __session cookie and drops Accept-Language, so the
// server page knows neither them nor the browser's language: it renders the default list,
// and this asks /api/client/explore for the right one.
function readCookie(name) {
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : "";
}
const writeCookie = (name, value, maxAge) => {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; samesite=lax; secure`;
};

const browserLanguages = () => (navigator.languages || [navigator.language]).join(",");

export default function ExploreList({ initial, q, children }) {
  const [list, setList] = useState(initial);
  const [near, setNear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(0);

  const load = useCallback(async () => {
    const at = parseNear(readCookie("ib_near"));
    const turn = ++latest.current;
    setNear(Boolean(at));
    setBusy(true);
    setError("");
    try {
      const next = await api("/api/client/explore", { body: { country: readCookie("ib_country"), near: at, q, languages: browserLanguages() } });
      if (turn === latest.current) setList(next);
    } catch (e) {
      if (turn === latest.current) setError(e.message);
    } finally {
      if (turn === latest.current) setBusy(false);
    }
  }, [q]);

  useEffect(() => {
    // Nothing chosen: only worth asking when there is another country to show first.
    const home = countryFromLanguages(browserLanguages());
    const elsewhere = initial.options.length > 1 && home !== initial.country && initial.options.some(([code]) => code === home);
    if (!readCookie("ib_country") && !readCookie("ib_near") && !elsewhere) return undefined;
    const start = setTimeout(load, 0);
    return () => clearTimeout(start);
  }, [load, initial]);

  const pickCountry = (code) => { writeCookie("ib_country", code, 31536000); load(); };
  const pickNear = (point) => { writeCookie("ib_near", point ? nearCookie(point) : "", point ? 86400 : 0); load(); };

  return (
    <>
      <div className="m-explore-tools">
        {(list.options.length > 1 || list.country !== "ALL") && <CountryPicker value={list.country} options={list.options} onChange={pickCountry} />}
        <NearMe active={near} onChange={pickNear} />
      </div>
      {error && <div className="m-alert" role="alert">{error}</div>}
      {children}
      {q && <p className="m-sub" style={{ margin: "0 0 12px" }}>{list.items.length} result{list.items.length === 1 ? "" : "s"} for “{q}”</p>}
      <div aria-busy={busy} style={busy ? { opacity: 0.55 } : undefined}>
        {list.items.length === 0 ? (
          <div className="m-empty"><Icon name="store" size={32} /><b>{q ? "No matches" : "No businesses listed yet"}</b>{q ? "Try another service, name or city." : "Check back soon."}{list.country !== "ALL" && " Or choose All countries above."}</div>
        ) : list.items.map((b) => (
          <Link key={b.businessId} href={`/m/client/business/${b.slug}`} className="m-shop" data-biz={b.businessId}>
            <div className="m-shop-cover" style={b.cover ? { backgroundImage: `url(${b.cover})` } : undefined}>
              {b.rating && <span className="m-rating"><Icon name="star" size={15} /> {b.rating.toFixed(1)} <small style={{ fontWeight: 500, color: "var(--muted)" }}>({b.reviews})</small></span>}
            </div>
            <div className="m-shop-body">
              <div className="m-avatar">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {b.logo ? <img src={b.logo} alt="" /> : initials(b.name)}
              </div>
              <div className="m-shop-text">
                <b>{b.name}</b>
                <span>{b.line}</span>
              </div>
              {b.publicBooking && <span className="m-btn small teal">Book</span>}
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
