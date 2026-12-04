import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/Icon";
import { mediaUrl } from "@/lib/business-display";
import { categoryOf, cityLabel } from "@/lib/directory-shared";

// Building blocks of the local business directory pages (app/(site)/business/directory).

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";
export const absolute = (path) => new URL(path, SITE).toString();

export function EntryCard({ entry, showCity = true }) {
  const cat = categoryOf(entry.category);
  const meta = [cat?.label, showCity ? cityLabel(entry.city, entry.state) : null].filter(Boolean).join(" · ");
  return (
    <Link href={entry.href} className="card card-hover dir-card" style={{ color: "inherit" }}>
      <div className="row nowrap">
        {entry.logoPath
          ? <Image unoptimized src={mediaUrl(entry.logoPath)} alt="" width={52} height={52} className="biz-thumb" style={{ width: 52, height: 52 }} />
          : <span className="biz-logo biz-logo-text dir-initial" aria-hidden="true">{entry.name[0]}</span>}
        <div style={{ minWidth: 0 }}>
          <b className="dir-card-name">{entry.name}</b>
          {meta && <span className="small muted truncate" style={{ display: "block" }}>{meta}</span>}
        </div>
      </div>
      {entry.tagline && <p className="small dir-card-tagline">{entry.tagline}</p>}
      <div className="row dir-card-foot">
        {entry.publicBooking && <span className="pill info"><Icon name="calendar" size={12} /> Book online</span>}
        {!entry.claimed && entry.phone && <span className="small muted"><Icon name="phone" size={12} /> {entry.phone}</span>}
        <span className="dir-card-go">View <Icon name="arrow" size={13} /></span>
      </div>
    </Link>
  );
}

export function EntryGrid({ entries, showCity = true }) {
  return <div className="grid-3 dir-grid">{entries.map((e) => <EntryCard key={`${e.kind}-${e.id}`} entry={e} showCity={showCity} />)}</div>;
}

// Visible trail plus its BreadcrumbList structured data. `items` = [{ name, href }].
export function Breadcrumbs({ items }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absolute(it.href) })),
  };
  return (
    <nav aria-label="Breadcrumb" className="dir-crumbs small">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
      {items.map((it, i) => (
        <span key={it.href}>
          {i > 0 && <span className="muted" aria-hidden="true"> / </span>}
          {i === items.length - 1 ? <span aria-current="page">{it.name}</span> : <Link href={it.href}>{it.name}</Link>}
        </span>
      ))}
    </nav>
  );
}

// Plain GET form: results are shareable links and work without JavaScript.
export function DirectorySearch({ cities, q = "", city = "" }) {
  return (
    <form action="/business/directory" className="dir-search" role="search">
      <div className="input-icon dir-search-q"><Icon name="search" size={16} /><input name="q" className="input" placeholder="Braids, barber, nails, tax…" defaultValue={q} aria-label="What are you looking for?" maxLength={60} /></div>
      <div className="input-icon dir-search-city">
        <Icon name="home" size={16} />
        <select name="city" className="input select" defaultValue={city} aria-label="City">
          <option value="">All cities</option>
          {cities.map((c) => <option key={c.slug} value={c.slug}>{cityLabel(c.city, c.state)}</option>)}
        </select>
      </div>
      <button className="btn btn-primary"><Icon name="search" size={16} /> Search</button>
    </form>
  );
}

// Tiles link to the city/category page when that city has the category, else to a search.
export function CategoryTiles({ categories, citySlug = "", pairs = null }) {
  const has = (cat) => citySlug && (!pairs || pairs.some((p) => p.city === citySlug && p.category === cat));
  return (
    <div className="dir-tiles">
      {categories.map((c) => (
        <Link key={c.slug} href={has(c.slug) ? `/business/directory/${citySlug}/${c.slug}` : `/business/directory?category=${c.slug}`} className="dir-tile">
          <span className="dir-tile-icon"><Icon name={c.icon} size={20} /></span>
          <span className="dir-tile-label">{c.label}</span>
          {typeof c.count === "number" && <span className="dir-tile-count">{c.count}</span>}
        </Link>
      ))}
    </div>
  );
}

export function OwnerCallout() {
  return (
    <section className="card dir-owner">
      <div>
        <span className="kicker">For business owners</span>
        <h2 style={{ margin: "6px 0" }}>Get your business found in Perry</h2>
        <p className="small" style={{ margin: 0 }}>Create a free page with your services, photos and online booking, or claim the listing we already added for you.</p>
      </div>
      <div className="row">
        <Link href="/business" className="btn btn-primary"><Icon name="store" size={16} /> List your business</Link>
        <Link href={`/contact?about=${encodeURIComponent("Claim my business listing")}`} className="btn btn-ghost">Claim a listing</Link>
      </div>
    </section>
  );
}

export function JsonLd({ data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
