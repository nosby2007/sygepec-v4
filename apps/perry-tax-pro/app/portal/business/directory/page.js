import Link from "next/link";
import QRCode from "qrcode";
import { getFirebaseSession, requireBusinessClient } from "@/lib/auth";
import { getOwnProfile } from "@/lib/business-booking";
import { myClaims, ownedListings } from "@/lib/directory-claims";
import { promotionFor, statsFor } from "@/lib/directory-promo";
import { featuredActive, lastMonthKey, monthKey, promoKey } from "@/lib/directory-shared";
import Icon from "@/components/Icon";
import { Kpi, PageHead } from "@/components/ui";

export const metadata = { title: "Directory & stats" };
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";
const STATUS = { CODE_SENT: ["code sent, not entered yet", "info"], PENDING: ["waiting for review", "warn"], APPROVED: ["verified", "up"], REJECTED: ["not approved", "down"] };
const pct = (now, before) => (before ? `${now >= before ? "+" : ""}${Math.round(((now - before) / before) * 100)}% vs last month` : "Last month: none yet");

export default async function DirectoryOwnerPage() {
  await requireBusinessClient();
  const session = await getFirebaseSession();
  const [profile, listings, claims, promo] = await Promise.all([getOwnProfile(session), ownedListings(session), myClaims(session), promotionFor(promoKey("business", session.uid))]);
  const published = profile?.status === "PUBLISHED";
  const keys = [promoKey("business", session.uid), ...listings.map((l) => promoKey("listing", l.slug))];
  const thisMonth = monthKey();
  const lastMonth = lastMonthKey();
  const stats = await statsFor(keys, [thisMonth, lastMonth]);
  const now = stats[thisMonth];
  const before = stats[lastMonth];
  const clicks = (s) => s.call + s.directions + s.website + s.book;
  const sharePath = published ? `/business/${profile.slug}` : listings[0] ? `/business/directory/listing/${listings[0].slug}` : null;
  const shareUrl = sharePath ? new URL(sharePath, SITE).toString() : null;
  const qr = shareUrl ? await QRCode.toDataURL(shareUrl, { margin: 1, width: 480, errorCorrectionLevel: "M" }).catch(() => null) : null;
  const openClaims = claims.filter((c) => c.status !== "APPROVED");

  return (
    <>
      <PageHead kicker="Business" icon="store" title="Directory & stats" desc="How people find you in the Perry local directory: page views, calls, directions and bookings, plus your share link and QR code.">
        <Link href="/business/directory" className="btn btn-ghost" target="_blank"><Icon name="eye" size={16} /> Open the directory</Link>
      </PageHead>

      {!published && (
        <div className="alert alert-info"><Icon name="info" size={16} /><span className="small">Your page is not published yet, so the directory {listings.length ? "shows your claimed listing" : "doesn't list you"}. <Link href="/portal/business/profile">Finish and publish your public page</Link>{profile?.category ? "" : " and pick a directory category"}.</span></div>
      )}
      {published && !profile.category && (
        <div className="alert alert-info"><Icon name="info" size={16} /><span className="small">Pick a <Link href="/portal/business/profile">directory category</Link> so you appear on the category pages people search for (for example &quot;hair braiding in Perry&quot;).</span></div>
      )}

      <div className="grid-4 stagger">
        <Kpi label="Page views this month" icon="eye" value={String(now.views)} foot={pct(now.views, before.views)} />
        <Kpi label="Calls & directions" icon="phone" tone="teal" value={String(now.call + now.directions)} foot={`Last month ${before.call + before.directions}`} />
        <Kpi label="Booking clicks" icon="calendar" tone="violet" value={String(now.book)} foot={`Last month ${before.book}`} />
        <Kpi label="All clicks" icon="trending" tone="gold" value={String(clicks(now))} foot={pct(clicks(now), clicks(before))} />
      </div>
      <p className="hint">Counted from the directory and your public page; visits by search-engine robots are left out. No visitor data is stored.</p>

      <div className="grid-main mt" style={{ alignItems: "start" }}>
        <div className="card stack-sm">
          <h3 style={{ margin: 0 }}>Share your page</h3>
          {shareUrl ? (
            <>
              <input className="input" readOnly value={shareUrl} aria-label="Your page link" />
              <p className="small muted" style={{ margin: 0 }}>Put the QR code on your counter, mirror, business cards or flyers: customers scan it to see your page{published && profile.publicBooking ? " and book" : ""}.</p>
              {qr && (
                <div className="row" style={{ alignItems: "center", gap: 18 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qr} alt={`QR code for ${shareUrl}`} width={180} height={180} style={{ borderRadius: 12, border: "1px solid var(--line)", background: "#fff", padding: 6 }} />
                  <a href={qr} download={`${(profile?.slug || listings[0]?.slug || "my-page")}-qr.png`} className="btn btn-ghost"><Icon name="download" size={16} /> Download QR code</a>
                </div>
              )}
            </>
          ) : (
            <p className="small" style={{ margin: 0 }}>Publish your public page to get your link and QR code.</p>
          )}
        </div>

        <div className="stack">
          <div className="card stack-sm">
            <h3 style={{ margin: 0 }}>Badges</h3>
            <span className="row nowrap small"><span className={`pill ${promo?.verified ? "up" : ""}`}><Icon name="shield" size={12} /> Verified</span>{promo?.verified ? "Shown on your page and cards." : "Claim your listing, or ask us to check your business."}</span>
            <span className="row nowrap small"><span className={`pill ${featuredActive(promo) ? "info" : ""}`}><Icon name="sparkle" size={12} /> Featured</span>{featuredActive(promo) ? `In the featured row${promo.featuredUntil ? ` until ${new Date(promo.featuredUntil).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}.` : <span>Not featured. <Link href={`/contact?about=${encodeURIComponent("Directory: featured placement")}`}>Ask about it</Link>.</span>}</span>
          </div>
          <div className="card stack-sm">
            <h3 style={{ margin: 0 }}>Claimed listings</h3>
            {listings.length ? listings.map((l) => (
              <div key={l.slug} className="row between small"><Link href={`/business/directory/listing/${l.slug}`} target="_blank">{l.name}</Link><span className="pill up">verified</span></div>
            )) : <p className="small muted" style={{ margin: 0 }}>Did we already list your business? <Link href="/business/directory?claim=1">Find it and claim it</Link>.</p>}
            {openClaims.map((c) => (
              <div key={c.id} className="row between small">
                <Link href={`/business/directory/listing/${c.listingSlug}/claim`}>{c.listingName}</Link>
                <span className={`pill ${STATUS[c.status]?.[1] || ""}`}>{STATUS[c.status]?.[0] || c.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}