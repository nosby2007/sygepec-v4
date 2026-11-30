import Link from "next/link";
import Icon from "@/components/Icon";
import { notFound } from "next/navigation";
import { BusinessCard } from "@/components/FindListing";
import { publishedBusinesses } from "@/lib/business-booking";
import { buildDirectory, searchBusinesses } from "@/lib/find";
import { SERVICE_CATEGORIES } from "@/lib/platform";

// Search results (?q=) are not indexed: the local service pages (/find/<service>/<town>)
// are the pages meant for search engines.
export async function generateMetadata({ searchParams }) {
  const q = String((await searchParams)?.q || "").trim();
  return {
    title: { absolute: "Find your service | InnovaCare Software" },
    description: "Search local providers for braids, auto repair, home care, cleaning, lawn care and more, and book online.",
    alternates: { canonical: "/find" },
    ...(q ? { robots: { index: false, follow: true } } : {}),
  };
}

export const dynamic = "force-dynamic";

export default async function FindPage({ searchParams }) {
  const q = String((await searchParams)?.q || "").trim().slice(0, 60);
  const all = await publishedBusinesses();
  // Hidden until the first provider is published, so visitors never land on an empty list.
  if (all.length === 0) notFound();
  const shown = searchBusinesses(all, q);
  // Crawlable links to the local service pages that exist; the search chips only
  // while no business is in a category yet.
  const directory = buildDirectory(all);
  return (
    <main>
      <section className="plat-hero plat-hero-sm">
        <div className="container">
          <span className="eyebrow">General services</span>
          <h1>Find your service</h1>
          <form className="plat-search" role="search" action="/find">
            <Icon name="search" size={20} />
            <input name="q" defaultValue={q} placeholder="What do you need? Travel, braids, doctor, lawn mowing…" aria-label="Search services" />
            <button className="btn btn-primary">Search</button>
          </form>
        </div>
      </section>
      <section className="section container">
        {directory.length > 0 ? (
          <nav aria-label="Browse by service" style={{ marginBottom: 32 }}>
            <h2>Browse by service</h2>
            <div className="plat-chips">
              {directory.map((c) => (
                <Link key={c.slug} href={`/find/${c.slug}`} className="plat-chip"><Icon name={c.icon} size={16} /> {c.label} ({c.businesses.length})</Link>
              ))}
            </div>
          </nav>
        ) : (
          <div className="plat-chips" aria-label="Popular services">
            {SERVICE_CATEGORIES.map((c) => (
              <Link key={c.q} href={`/find?q=${encodeURIComponent(c.q)}`} className={`plat-chip${q.toLowerCase() === c.q ? " on" : ""}`}>
                <Icon name={c.icon} size={16} /> {c.label}
              </Link>
            ))}
          </div>
        )}
        <div className="row between plat-results-head">
          <h2>{q ? <>Results for “{q}”</> : "All providers"}</h2>
          {q && <Link href="/find" className="small">Clear search</Link>}
        </div>
        {shown.length === 0 ? (
          <div className="card plat-empty">
            <Icon name="search" size={28} />
            <h3>{q ? "No providers match yet" : "No providers listed yet"}</h3>
            <p className="muted">{q ? "Try another word, or a nearby town." : "Providers are joining the platform."} Do you offer this service? <Link href="/business">List your business</Link>.</p>
          </div>
        ) : (
          <div className="grid-3">
            {shown.map((b) => <BusinessCard key={b.businessId} b={b} />)}
          </div>
        )}
      </section>
    </main>
  );
}
