import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Icon from "@/components/Icon";
import { Breadcrumbs, EntryBadges, JsonLd, absolute } from "@/components/Directory";
import { addressLine } from "@/lib/business-display";
import { publicListing, promotionsMap } from "@/lib/directory";
import { getDocument } from "@/lib/firebase";
import { resolveBusiness } from "@/lib/business-booking";
import { TrackedLink } from "@/components/DirectoryTrack";
import { countView } from "@/lib/directory-views";
import { categoryOf, citySlug, cityLabel, displayCity, promoKey, withBadges } from "@/lib/directory-shared";

// A business the admin listed from public facts. It has no booking, photos or reviews until
// its owner claims it; the page says so plainly and offers the claim. Once claimed and the
// owner's own page is live, the listing sends visitors there.

export async function generateMetadata({ params }) {
  const l = await publicListing((await params).slug);
  if (!l) return { title: "Listing not found", robots: { index: false } };
  const cat = categoryOf(l.category);
  const title = `${l.name}, ${cat?.label.toLowerCase() || "local business"} in ${cityLabel(l.city, l.state)}`;
  const description = l.tagline || `${l.name} in ${cityLabel(l.city, l.state)}${l.phone ? `. Call ${l.phone}` : ""}. Address, hours and directions.`;
  const path = `/business/directory/listing/${l.slug}`;
  return { title, description, alternates: { canonical: path }, openGraph: { title, description, url: path, type: "website" } };
}

export default async function ListingPage({ params }) {
  const l = await publicListing((await params).slug);
  if (!l) notFound();
  if (l.claimStatus === "CLAIMED" && l.linkedBusinessId) {
    const owner = await getDocument(`bizProfiles/${l.linkedBusinessId}`, null).catch(() => null);
    if (owner?.status === "PUBLISHED" && await resolveBusiness(owner.slug)) redirect(`/business/${owner.slug}`);
  }
  const entryKey = promoKey("listing", l.slug);
  await countView(entryKey);
  const [badges] = withBadges([{ kind: "listing", key: entryKey, claimed: l.claimStatus === "CLAIMED", createdAt: l.createdAt }], await promotionsMap());
  const claimed = l.claimStatus === "CLAIMED";
  const cat = categoryOf(l.category);
  const cSlug = citySlug(l.city, l.state);
  const city = cityLabel(l.city, l.state);
  const address = addressLine(l);
  const path = `/business/directory/listing/${l.slug}`;
  const directions = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.name}, ${address}`)}` : null;
  const claimHref = `/business/directory/listing/${l.slug}/claim`;
  const removeHref = `/contact?about=${encodeURIComponent(`Remove business listing: ${l.name} (${l.slug})`)}`;
  const crumbs = [{ name: "Directory", href: "/business/directory" }, { name: city, href: `/business/directory/${cSlug}` }];
  if (cat) crumbs.push({ name: cat.label, href: `/business/directory/${cSlug}/${cat.slug}` });
  crumbs.push({ name: l.name, href: path });

  return (
    <main className="section container dir-page">
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "LocalBusiness", name: l.name, url: absolute(path),
        ...(l.description ? { description: l.description } : {}),
        ...(l.phone ? { telephone: l.phone } : {}),
        ...(l.website ? { sameAs: [l.website] } : {}),
        ...(address ? { address: { "@type": "PostalAddress", streetAddress: l.address || undefined, addressLocality: l.city, addressRegion: l.state, postalCode: l.zip || undefined } } : {}),
      }} />
      <Breadcrumbs items={crumbs} />
      <div className="grid-main" style={{ alignItems: "start" }}>
        <div className="stack">
          <section className="card stack-sm">
            <div className="row nowrap" style={{ gap: 16 }}>
              <span className="biz-logo biz-logo-text" aria-hidden="true">{l.name[0]}</span>
              <div style={{ minWidth: 0 }}>
                <h1 style={{ margin: 0 }}>{l.name}</h1>
                <p className="small muted" style={{ margin: "4px 0 0" }}>{[cat?.label, city].filter(Boolean).join(" · ")}</p>
                <EntryBadges entry={badges} />
              </div>
            </div>
            {l.tagline && <p className="lead" style={{ margin: 0 }}>{l.tagline}</p>}
            {l.description && <p style={{ margin: 0, whiteSpace: "pre-line" }}>{l.description}</p>}
            <div className="row">
              {l.phone && <TrackedLink entryKey={entryKey} event="call" href={`tel:${l.phone.replace(/[^\d+]/g, "")}`} className="btn btn-primary"><Icon name="phone" size={16} /> Call {l.phone}</TrackedLink>}
              {directions && <TrackedLink entryKey={entryKey} event="directions" href={directions} target="_blank" rel="noopener noreferrer" className="btn btn-ghost"><Icon name="home" size={16} /> Directions</TrackedLink>}
              {l.website && <TrackedLink entryKey={entryKey} event="website" href={l.website} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-ghost"><Icon name="link" size={16} /> Website</TrackedLink>}
            </div>
          </section>

          <section className="card stack-sm">
            <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Details</h2>
            {address && <p className="row nowrap small" style={{ margin: 0 }}><Icon name="home" size={15} />{address}</p>}
            {l.hours && <p className="row nowrap small" style={{ margin: 0, alignItems: "flex-start" }}><Icon name="clock" size={15} /><span style={{ whiteSpace: "pre-line" }}>{l.hours}</span></p>}
            <p className="hint" style={{ margin: 0 }}>Listed from public business information. Hours and details can change: call ahead to confirm.</p>
          </section>
        </div>

        <aside className="stack">
          {claimed ? (
            <section className="card stack-sm dir-claim">
              <span className="pill up" style={{ alignSelf: "flex-start" }}><Icon name="shield" size={12} /> Claimed by the owner</span>
              <p className="small" style={{ margin: 0 }}>The owner verified this listing and is setting up their own page. Call ahead to confirm hours.</p>
            </section>
          ) : (
            <section className="card stack-sm dir-claim">
              <span className="pill warn" style={{ alignSelf: "flex-start" }}><Icon name="info" size={12} /> Unclaimed listing</span>
              <h2 style={{ margin: 0, fontSize: "1.15rem" }}>Is this your business?</h2>
              <p className="small" style={{ margin: 0 }}>Claim this page for free. Verify by a code sent to the business phone, or by proof we check. Then update the details, add photos and services, and take bookings online.</p>
              <Link href={claimHref} className="btn btn-primary" id="dir-claim"><Icon name="shield" size={16} /> Claim this business</Link>
            </section>
          )}
          {cat && (
            <Link href={`/business/directory/${cSlug}/${cat.slug}`} className="card card-hover small" style={{ color: "inherit" }}>
              More {cat.plural.toLowerCase()} in {displayCity(l.city)} <Icon name="arrow" size={13} />
            </Link>
          )}
          <p className="hint">Wrong information, or want this listing removed? <Link href={removeHref}>Ask us to remove it</Link>.</p>
        </aside>
      </div>
    </main>
  );
}
