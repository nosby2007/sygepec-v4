import Link from "next/link";
import Icon from "@/components/Icon";
import { Empty } from "@/components/ui";
import { CategoryTiles, CollectionCards, DirectorySearch, EntryGrid, FeaturedRow, JsonLd, OwnerCallout, absolute } from "@/components/Directory";
import { directoryEntries } from "@/lib/directory";
import { activeCollections } from "@/lib/directory-promo";
import { HOME_CITY, categoryForQuery, categoryOf, cityLabel, directoryIndex, isCategory, orderForQuery, searchEntries } from "@/lib/directory-shared";

const TITLE = "Perry, GA business directory: find and book local businesses";
const DESCRIPTION = "Find local businesses in Perry, Warner Robins and Middle Georgia: hair braiding, barbers, nails, tax, home services and more. Book online where available.";

export async function generateMetadata({ searchParams }) {
  const sp = await searchParams;
  const filtered = Boolean(sp?.q || sp?.city || sp?.category || sp?.claim);
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: "/business/directory" },
    openGraph: { title: TITLE, description: DESCRIPTION, url: "/business/directory", type: "website", images: [{ url: "/photos/owner.jpg", alt: "A local business owner in Middle Georgia" }] },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/photos/owner.jpg"] },
    // Search result pages are for visitors; the city and category pages are what gets indexed.
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function DirectoryPage({ searchParams }) {
  const sp = await searchParams;
  const q = String(sp?.q || "").trim().slice(0, 60);
  const [all, collections] = await Promise.all([directoryEntries(), activeCollections()]);
  const index = directoryIndex(all);
  const city = index.cities.some((c) => c.slug === sp?.city) ? sp.city : "";
  const category = isCategory(sp?.category) ? sp.category : "";
  const searching = Boolean(q || city || category);

  if (searching) {
    const results = orderForQuery(searchEntries(all, { q, city, category }), q);
    // "braids" in Perry -> point to the indexed page for that pair when it exists.
    const suggested = categoryForQuery(q) || category;
    const pair = suggested && index.pairs.find((p) => p.category === suggested && p.city === (city || HOME_CITY.slug));
    const cityInfo = index.cities.find((c) => c.slug === city);
    const heading = [category ? categoryOf(category).plural : q ? `“${q}”` : "Businesses", cityInfo ? `in ${cityLabel(cityInfo.city, cityInfo.state)}` : ""].filter(Boolean).join(" ");
    return (
      <main className="section container dir-page">
        <h1 className="dir-h1">{heading}</h1>
        <DirectorySearch cities={index.cities} q={q} city={city} />
        {sp?.claim && <ClaimHint />}
        <p className="small muted" style={{ margin: "14px 0" }}>{results.length} {results.length === 1 ? "result" : "results"} · <Link href="/business/directory">Clear search</Link></p>
        {pair && <p className="small"><Link href={`/business/directory/${pair.city}/${pair.category}`} className="pub-link">See all {categoryOf(pair.category).plural.toLowerCase()} in {cityLabel(index.cities.find((c) => c.slug === pair.city).city, index.cities.find((c) => c.slug === pair.city).state)} <Icon name="arrow" size={14} /></Link></p>}
        {results.length ? <EntryGrid entries={results} /> : (
          <div className="card"><Empty icon="search" title="No matches yet">Try another word or city, or <Link href="/business/directory">browse every category</Link>.</Empty></div>
        )}
        <div className="mt-lg"><OwnerCallout /></div>
      </main>
    );
  }

  const home = index.cities.find((c) => c.slug === HOME_CITY.slug);
  const bookable = all.filter((e) => e.publicBooking).slice(0, 6);
  const featured = all.filter((e) => e.featured);
  const local = all.filter((e) => e.citySlug === HOME_CITY.slug && !e.publicBooking).slice(0, 9);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Perry, GA business directory",
    description: DESCRIPTION,
    url: absolute("/business/directory"),
  };

  return (
    <main className="dir-page">
      <JsonLd data={jsonLd} />
      <section className="dir-hero">
        <div className="container">
          <span className="eyebrow"><span className="dot" />Perry, Georgia · Local directory</span>
          <h1>Find and book local businesses in Perry</h1>
          <p className="lead">Braiders, barbers, nail techs, tax pros, home services and more, from Perry to Warner Robins. {all.length > 0 && <b>{all.length} local {all.length === 1 ? "business" : "businesses"} listed.</b>}</p>
          <DirectorySearch cities={index.cities} />
          {sp?.claim && <div className="mt"><ClaimHint /></div>}
          {index.cities.length > 0 && (
            <div className="dir-cities">
              {index.cities.slice(0, 8).map((c) => <Link key={c.slug} href={`/business/directory/${c.slug}`} className="tag">{cityLabel(c.city, c.state)} · {c.count}</Link>)}
            </div>
          )}
        </div>
      </section>

      <div className="section container">
        {all.length === 0 ? (
          <div className="card"><Empty icon="building" title="The directory opens soon">Run a business in Perry? <Link href="/business">Create your free page</Link> and be one of the first listed.</Empty></div>
        ) : (
          <>
            {featured.length > 0 && <div style={{ marginBottom: 28 }}><FeaturedRow entries={featured} /></div>}
            <h2 className="dir-h2">Browse by category</h2>
            <CategoryTiles categories={index.categories} citySlug={home ? HOME_CITY.slug : ""} pairs={index.pairs} />

            {collections.length > 0 && (
              <section className="mt-lg">
                <h2 className="dir-h2">This season in Middle Georgia</h2>
                <CollectionCards collections={collections} />
              </section>
            )}

            {bookable.length > 0 && (
              <section className="mt-lg">
                <div className="row between"><h2 className="dir-h2">Book online today</h2></div>
                <EntryGrid entries={bookable} />
              </section>
            )}

            {local.length > 0 && (
              <section className="mt-lg">
                <div className="row between">
                  <h2 className="dir-h2">More in Perry</h2>
                  <Link href={`/business/directory/${HOME_CITY.slug}`} className="pub-link small">All of Perry <Icon name="arrow" size={14} /></Link>
                </div>
                <EntryGrid entries={local} showCity={false} />
              </section>
            )}
          </>
        )}
        <div className="mt-lg"><OwnerCallout /></div>
      </div>
    </main>
  );
}

function ClaimHint() {
  return (
    <div className="alert alert-info" id="dir-claim-hint"><Icon name="shield" size={16} /><span className="small">To claim your business, search for it, open its page and press <b>Claim this business</b>. Not listed yet? <Link href="/business">Create your free page</Link> instead.</span></div>
  );
}