import Link from "next/link";
import { getFirebaseSession } from "@/lib/auth";
import { fillMissingPosition, publicServices, publishedBusinesses } from "@/lib/business-booking";
import { publicFeedback } from "@/lib/business-growth";
import { mediaUrl } from "@/lib/business-display";
import { cookies, headers } from "next/headers";
import { averageRating, exploreCountry, searchBusinesses } from "@/lib/client-app";
import { countryFromLanguages, placeLine } from "@/lib/regions";
import CountryPicker from "@/components/mobile/CountryPicker";
import NearMe from "@/components/mobile/NearMe";
import { formatDistance, parseNear, sortByDistance } from "@/lib/geo";
import { nextClientBooking } from "@/lib/client-bookings";
import { listFavorites } from "@/lib/client-favorites";
import { formatInZone } from "@/lib/timezone";
import Icon from "@/components/Icon";
import Bell from "@/components/mobile/Bell";
import { initials } from "@/components/mobile/format";
import { BLOCK_COOKIE, parseIdList } from "@/lib/content-safety";

export const metadata = { title: "Explore" };
export const dynamic = "force-dynamic";

// Explore: local businesses that take bookings through InnovaBook, searchable by name,
// service or city. Open to everyone so new clients can look around before signing up.
export default async function Page({ searchParams }) {
  const q = String((await searchParams)?.q || "").trim().slice(0, 60);
  const [session, published, jar, head] = await Promise.all([getFirebaseSession(), publishedBusinesses(), cookies(), headers()]);
  // Businesses this person blocked (report/block, App Store guideline 1.2) never show.
  const blocked = parseIdList(jar.get(BLOCK_COOKIE)?.value);
  const all = blocked.length ? published.filter((b) => !blocked.includes(b.businessId)) : published;
  // Businesses of the person's country first: their saved choice, else their browser's.
  const place = exploreCountry(all, { chosen: jar.get("ib_country")?.value, detected: countryFromLanguages(head.get("accept-language")) });
  // "Near me": the position the browser keeps (about 1 km), nearest first (lib/geo.js).
  const near = parseNear(jar.get("ib_near")?.value);
  const unit = place.country === "ALL" ? countryFromLanguages(head.get("accept-language")) || "US" : place.country;
  fillMissingPosition(all).catch(() => null);
  const listed = await Promise.all(sortByDistance(place.businesses, near).slice(0, 60).map(async (b) => {
    const [services, reviews] = await Promise.all([publicServices(b.businessId).catch(() => []), publicFeedback(b.businessId).catch(() => [])]);
    return { ...b, services: services.map((s) => s.name), rating: averageRating(reviews), reviews: reviews.length };
  }));
  const shown = searchBusinesses(listed, q);
  const [next, favorites] = session
    ? await Promise.all([nextClientBooking(session).catch(() => null), listFavorites(session).catch(() => [])])
    : [null, []];
  // Saved businesses that are still listed, newest saved first.
  // Saved ones show whatever country Explore is set to.
  const saved = favorites.map((f) => all.find((b) => b.businessId === f.businessId)).filter(Boolean);

  return (
    <main className="m-main">
      <div className="m-head">
        <div>
          <p className="m-hello">{session ? `Hi ${session.name.split(" ")[0]}` : "Welcome to InnovaBook"}</p>
          <h1>Book local</h1>
        </div>
        {session ? <Bell app="client" /> : <Link className="m-btn small" href="/m/login?next=/m/client">Sign in</Link>}
      </div>
      <form role="search" className="m-search"><Icon name="search" size={20} /><input type="search" name="q" defaultValue={q} placeholder="Service, business or city" aria-label="Search businesses" /></form>
      <div className="m-explore-tools">
        {place.options.length > 1 || place.country !== "ALL" ? <CountryPicker value={place.country} options={place.options} q={q} /> : null}
        <NearMe active={Boolean(near)} />
      </div>
      <Link href="/m/client/innovai" className="m-ai-ask"><Icon name="sparkle" size={18} /> Ask InnovAI: &ldquo;braids Saturday morning near me&rdquo;</Link>

      {next && !q && (
        <Link href="/m/client/bookings" className="m-hero" style={{ display: "block", textDecoration: "none" }}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase" }}>Your next booking</p>
          <h3 style={{ margin: "6px 0 2px" }}>{next.service}</h3>
          <p style={{ margin: 0 }}>{next.businessName} · {formatInZone(new Date(next.startMs).toISOString(), next.timeZone, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
        </Link>
      )}

      {saved.length > 0 && !q && (
        <>
          <div className="m-section"><h2>Saved</h2></div>
          <div className="m-saved" role="list">
            {saved.map((b) => (
              <Link key={b.businessId} role="listitem" href={`/m/client/business/${b.slug}`}>
                <div className="m-avatar">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {b.logoPath ? <img src={mediaUrl(b.logoPath)} alt="" /> : initials(b.name)}
                </div>
                <span>{b.name}</span>
              </Link>
            ))}
          </div>
          <div className="m-section"><h2>All businesses</h2></div>
        </>
      )}

      {q && <p className="m-sub" style={{ margin: "0 0 12px" }}>{shown.length} result{shown.length === 1 ? "" : "s"} for “{q}”</p>}
      {shown.length === 0 ? (
        <div className="m-empty"><Icon name="store" size={32} /><b>{q ? "No matches" : "No businesses listed yet"}</b>{q ? "Try another service, name or city." : "Check back soon."}{place.country !== "ALL" && " Or choose All countries above."}</div>
      ) : shown.map((b) => (
        <Link key={b.businessId} href={`/m/client/business/${b.slug}`} className="m-shop">
          <div className="m-shop-cover" style={b.coverPath ? { backgroundImage: `url(${mediaUrl(b.coverPath)})` } : undefined}>
            {b.rating && <span className="m-rating"><Icon name="star" size={15} /> {b.rating.toFixed(1)} <small style={{ fontWeight: 500, color: "var(--muted)" }}>({b.reviews})</small></span>}
          </div>
          <div className="m-shop-body">
            <div className="m-avatar">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {b.logoPath ? <img src={mediaUrl(b.logoPath)} alt="" /> : initials(b.name)}
            </div>
            <div className="m-shop-text">
              <b>{b.name}</b>
              <span>{[b.distanceKm != null ? formatDistance(b.distanceKm, unit) : "", b.tagline, placeLine(b.city, b.region, b.country)].filter(Boolean).join(" · ") || b.services.slice(0, 3).join(" · ")}</span>
            </div>
            {b.publicBooking && <span className="m-btn small teal">Book</span>}
          </div>
        </Link>
      ))}

      <div className="m-invite">
        <h3>Run a small business?</h3>
        <p>Take bookings and card payments, keep your books and get tax help, all in the InnovaBook Business app.</p>
        <Link className="m-btn" href="/business">Get InnovaBook Business</Link>
      </div>
    </main>
  );
}
