import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/Icon";
import { mediaUrl } from "@/lib/business-display";
import { cityName } from "@/lib/find";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";
const abs = (path) => new URL(path, SITE).toString();

// One provider in a list: the same card on /find and on the local service pages.
export function BusinessCard({ b }) {
  const where = cityName(b);
  return (
    <Link href={`/business/${b.slug}`} className="card card-hover stack-sm" style={{ color: "inherit" }}>
      <div className="row nowrap">
        {b.logoPath ? <Image unoptimized src={mediaUrl(b.logoPath)} alt="" width={48} height={48} className="biz-thumb" style={{ width: 48, height: 48 }} /> : <span className="biz-logo biz-logo-text" style={{ width: 48, height: 48, fontSize: "1.3rem" }}>{b.name[0]}</span>}
        <div style={{ minWidth: 0 }}><b className="truncate" style={{ display: "block" }}>{b.name}</b>{where && <span className="small muted">{where}</span>}</div>
      </div>
      {b.tagline && <p className="small" style={{ margin: 0 }}>{b.tagline}</p>}
      {b.publicBooking && <span className="pill info" style={{ alignSelf: "flex-start" }}><Icon name="calendar" size={12} /> Online booking</span>}
    </Link>
  );
}

// Breadcrumbs and the provider list as schema.org data, built only from listed facts.
function jsonLd({ category, city, businesses, path }) {
  const crumbs = [["Find a service", "/find"], [category.label, `/find/${category.slug}`]];
  if (city) crumbs.push([city.name, path]);
  return [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map(([name, href], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(href) })),
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: city ? `${category.label} in ${city.name}` : category.label,
      numberOfItems: businesses.length,
      itemListElement: businesses.map((b, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/business/${b.slug}`), name: b.name })),
    },
  ];
}

// A local service page: /find/<category> or /find/<category>/<town>.
export function FindListing({ page, copy, path }) {
  const { category, city, businesses } = page;
  const otherTowns = category.cities.filter((t) => !city || t.slug !== city.slug);
  return (
    <main>
      {jsonLd({ category, city, businesses, path }).map((d, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, "\\u003c") }} />
      ))}
      <section className="plat-hero plat-hero-sm">
        <div className="container">
          <nav aria-label="Breadcrumb" className="small" style={{ marginBottom: 12, color: "rgba(255,255,255,.86)" }}>
            <Link href="/find" style={{ color: "#fff" }}>Find a service</Link>
            {" / "}
            {city ? <Link href={`/find/${category.slug}`} style={{ color: "#fff" }}>{category.label}</Link> : <span aria-current="page">{category.label}</span>}
            {city && <>{" / "}<span aria-current="page">{city.name}</span></>}
          </nav>
          <h1>{copy.title}</h1>
          <p style={{ maxWidth: 680 }}>{copy.intro}</p>
          <form className="plat-search" role="search" action="/find">
            <Icon name="search" size={20} />
            <input name="q" placeholder="Search another service or town" aria-label="Search services" />
            <button className="btn btn-primary">Search</button>
          </form>
        </div>
      </section>
      <section className="section container">
        <div className="row between plat-results-head">
          <h2>{businesses.length} {businesses.length === 1 ? category.one : category.plural}{city ? ` in ${city.name}` : ""}</h2>
        </div>
        <div className="grid-3">
          {businesses.map((b) => <BusinessCard key={b.businessId} b={b} />)}
        </div>
        {otherTowns.length > 0 && (
          <div style={{ marginTop: 40 }}>
            <h3>{city ? `${category.label} in other towns` : `${category.label} by town`}</h3>
            <div className="plat-chips" aria-label="Towns">
              {otherTowns.map((t) => (
                <Link key={t.slug} href={`/find/${category.slug}/${t.slug}`} className="plat-chip"><Icon name="home" size={16} /> {t.name} ({t.businesses.length})</Link>
              ))}
            </div>
          </div>
        )}
        <div className="card" style={{ marginTop: 40 }}>
          <h3 style={{ marginTop: 0 }}>Do you offer {category.label.toLowerCase()}{city ? ` in ${city.name}` : ""}?</h3>
          <p className="muted">List your business on InnovaCare: a public page, online booking, bookkeeping and tax help in one place.</p>
          <Link href="/business" className="btn btn-primary">List your business</Link>
        </div>
      </section>
    </main>
  );
}
