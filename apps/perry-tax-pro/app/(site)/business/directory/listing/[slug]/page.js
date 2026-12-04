import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import { Breadcrumbs, JsonLd, absolute } from "@/components/Directory";
import { addressLine } from "@/lib/business-display";
import { publicListing } from "@/lib/directory";
import { categoryOf, citySlug, cityLabel } from "@/lib/directory-shared";

// A business the admin listed from public facts. It has no booking, photos or reviews until
// its owner claims it; the page says so plainly and offers the claim.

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
  const cat = categoryOf(l.category);
  const cSlug = citySlug(l.city, l.state);
  const city = cityLabel(l.city, l.state);
  const address = addressLine(l);
  const path = `/business/directory/listing/${l.slug}`;
  const directions = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.name}, ${address}`)}` : null;
  const claimHref = `/contact?about=${encodeURIComponent(`Claim business listing: ${l.name} (${l.slug})`)}`;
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
              </div>
            </div>
            {l.tagline && <p className="lead" style={{ margin: 0 }}>{l.tagline}</p>}
            {l.description && <p style={{ margin: 0, whiteSpace: "pre-line" }}>{l.description}</p>}
            <div className="row">
              {l.phone && <a href={`tel:${l.phone.replace(/[^\d+]/g, "")}`} className="btn btn-primary"><Icon name="phone" size={16} /> Call {l.phone}</a>}
              {directions && <a href={directions} target="_blank" rel="noopener noreferrer" className="btn btn-ghost"><Icon name="home" size={16} /> Directions</a>}
              {l.website && <a href={l.website} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-ghost"><Icon name="link" size={16} /> Website</a>}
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
          <section className="card stack-sm dir-claim">
            <span className="pill warn" style={{ alignSelf: "flex-start" }}><Icon name="info" size={12} /> Unclaimed listing</span>
            <h2 style={{ margin: 0, fontSize: "1.15rem" }}>Is this your business?</h2>
            <p className="small" style={{ margin: 0 }}>Claim this page for free. Once we verify that you own the business, you can update the details, add photos and services, and take bookings online.</p>
            <Link href={claimHref} className="btn btn-primary" id="dir-claim"><Icon name="shield" size={16} /> Claim this business</Link>
          </section>
          {cat && (
            <Link href={`/business/directory/${cSlug}/${cat.slug}`} className="card card-hover small" style={{ color: "inherit" }}>
              More {cat.plural.toLowerCase()} in {l.city} <Icon name="arrow" size={13} />
            </Link>
          )}
          <p className="hint">Wrong information, or want this listing removed? <Link href={removeHref}>Ask us to remove it</Link>.</p>
        </aside>
      </div>
    </main>
  );
}
