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
          <EntryBadges entry={entry} />
        </div>
      </div>
      {entry.tagline && <p className="small dir-card-tagline">{entry.tagline}</p>}
      <div className="row dir-card-foot">
        {entry.publicBooking && <span className="pill info"><Icon name="calendar" size={12} /> Book online</span>}
        {entry.kind === "listing" && entry.phone && <span className="small muted"><Icon name="phone" size={12} /> {entry.phone}</span>}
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
        <Link href="/business/directory?claim=1" className="btn btn-ghost">Claim a listing</Link>
      </div>
    </section>
  );
}

export function JsonLd({ data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

// Featured is a placement the directory chose and says so; Verified means the admin checked
// the business or its owner passed a claim; New is a page under 30 days old.
export function EntryBadges({ entry }) {
  if (!entry?.featured && !entry?.verified && !entry?.isNew) return null;
  return (
    <span className="dir-badges">
      {entry.featured && <span className="pill dir-featured" title="Featured by the InnovaTax directory"><Icon name="sparkle" size={11} /> Featured</span>}
      {entry.verified && <span className="pill up" title="Owner verified"><Icon name="shield" size={11} /> Verified</span>}
      {entry.isNew && <span className="pill info">New</span>}
    </span>
  );
}

export function FeaturedRow({ entries, title = "Featured in Perry" }) {
  if (!entries.length) return null;
  return (
    <section className="stack-sm dir-featured-row">
      <div className="row between"><h2 style={{ margin: 0 }}>{title}</h2><span className="hint">Chosen by the directory team · labelled &quot;Featured&quot;</span></div>
      <EntryGrid entries={entries.slice(0, 6)} />
    </section>
  );
}

export function CollectionCards({ collections }) {
  if (!collections.length) return null;
  return (
    <div className="dir-collections">
      {collections.map((c) => (
        <Link key={c.slug} href={`/business/directory/collections/${c.slug}`} className="card card-hover dir-collection" style={{ color: "inherit" }}>
          <span className="kicker">This season</span>
          <b>{c.title}</b>
          {c.intro && <span className="small muted dir-card-tagline">{c.intro}</span>}
          <span className="dir-card-go">See the list <Icon name="arrow" size={13} /></span>
        </Link>
      ))}
    </div>
  );
}