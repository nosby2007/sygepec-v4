import { photoUrl } from "@/lib/photo-url";
import Link from "next/link";
import { getFirebaseSession } from "@/lib/auth";
import { fillMissingPosition, openBusinesses } from "@/lib/business-booking";
import { mediaUrl } from "@/lib/business-display";
import { headers } from "next/headers";
import { exploreList } from "@/lib/explore";
import ExploreList from "@/components/mobile/ExploreList";
import { nextClientBooking } from "@/lib/client-bookings";
import { listFavorites } from "@/lib/client-favorites";
import { formatInZone } from "@/lib/timezone";
import Icon from "@/components/Icon";
import Bell from "@/components/mobile/Bell";
import { initials } from "@/components/mobile/format";
import { SafetyStyle } from "@/components/mobile/ContentSafety";

export const metadata = { title: "Explore" };
export const dynamic = "force-dynamic";

// Explore: local businesses that take bookings through InnovaBook, searchable by name,
// service or city. Open to everyone so new clients can look around before signing up.
export default async function Page({ searchParams }) {
  const q = String((await searchParams)?.q || "").trim().slice(0, 60);
  const [session, all, head] = await Promise.all([getFirebaseSession(), openBusinesses(), headers()]);
  fillMissingPosition(all).catch(() => null);
  // Businesses of the browser's country first. A country the person chose and "Near me" are
  // kept in their browser and applied by ExploreList.
  const initial = await exploreList(all, { q, languages: head.get("accept-language") });
  const [next, favorites] = session
    ? await Promise.all([nextClientBooking(session).catch(() => null), listFavorites(session).catch(() => [])])
    : [null, []];
  // Saved businesses that are still listed, newest saved first.
  // Saved ones show whatever country Explore is set to.
  const saved = favorites.map((f) => all.find((b) => b.businessId === f.businessId)).filter(Boolean);

  return (
    <main className="m-main">
      {/* Businesses this person blocked (data-biz) are hidden in the browser. */}
      <SafetyStyle />
      <div className="m-head">
        <div>
          <p className="m-hello">{session ? `Hi ${session.name.split(" ")[0]}` : "Welcome to InnovaBook"}</p>
          <h1>Book local</h1>
        </div>
        {session ? <Bell app="client" /> : <Link className="m-btn small" href="/m/login?next=/m/client">Sign in</Link>}
      </div>
      <form role="search" className="m-search"><Icon name="search" size={20} /><input type="search" name="q" defaultValue={q} placeholder="Service, business or city" aria-label="Search businesses" /></form>
      <ExploreList key={q} initial={initial} q={q}>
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
                <Link key={b.businessId} role="listitem" href={`/m/client/business/${b.slug}`} data-biz={b.businessId}>
                  <div className="m-avatar">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {b.logoPath ? <img src={photoUrl(mediaUrl(b.logoPath), 128)} alt="" /> : initials(b.name)}
                  </div>
                  <span>{b.name}</span>
                </Link>
              ))}
            </div>
            <div className="m-section"><h2>All businesses</h2></div>
          </>
        )}

      </ExploreList>

      <div className="m-invite">
        <h3>Run a small business?</h3>
        <p>Take bookings and card payments, keep your books and get tax help, all in the InnovaBook Business app.</p>
        <Link className="m-btn" href="/business">Get InnovaBook Business</Link>
      </div>
    </main>
  );
}
