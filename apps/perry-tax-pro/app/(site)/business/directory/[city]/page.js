import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import { Breadcrumbs, CategoryTiles, DirectorySearch, EntryGrid, JsonLd, OwnerCallout, absolute } from "@/components/Directory";
import { directoryEntries } from "@/lib/directory";
import { categoryOf, cityLabel, directoryIndex } from "@/lib/directory-shared";

// One page per city that has at least one listed business (e.g. /business/directory/perry-ga).
async function load(slug) {
  const all = await directoryEntries();
  const index = directoryIndex(all);
  const city = index.cities.find((c) => c.slug === slug);
  if (!city) return null;
  const entries = all.filter((e) => e.citySlug === slug);
  return { all, index, city, entries, name: cityLabel(city.city, city.state) };
}

export async function generateMetadata({ params }) {
  const data = await load((await params).city);
  if (!data) return { title: "City not found", robots: { index: false } };
  const title = `Local businesses in ${data.name}`;
  const description = `${data.entries.length} local ${data.entries.length === 1 ? "business" : "businesses"} in ${data.name}: ${[...new Set(data.entries.map((e) => categoryOf(e.category)?.label?.toLowerCase()).filter(Boolean))].slice(0, 5).join(", ") || "services near you"}. See contact details and hours, and book online where available.`;
  const path = `/business/directory/${data.city.slug}`;
  return { title, description, alternates: { canonical: path }, openGraph: { title, description, url: path, type: "website", images: [{ url: "/photos/owner.jpg", alt: "A local business owner in Middle Georgia" }] }, twitter: { card: "summary_large_image", title, description, images: ["/photos/owner.jpg"] } };
}

export default async function CityPage({ params }) {
  const data = await load((await params).city);
  if (!data) notFound();
  const { index, city, entries, name } = data;
  const cats = index.pairs.filter((p) => p.city === city.slug).map((p) => ({ ...categoryOf(p.category), count: p.count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const path = `/business/directory/${city.slug}`;
  const others = index.cities.filter((c) => c.slug !== city.slug).slice(0, 10);

  return (
    <main className="section container dir-page">
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "CollectionPage", name: `Local businesses in ${name}`, url: absolute(path),
        about: { "@type": "City", name: city.city, containedInPlace: city.state ? { "@type": "State", name: city.state } : undefined },
      }} />
      <Breadcrumbs items={[{ name: "Directory", href: "/business/directory" }, { name, href: path }]} />
      <h1 className="dir-h1">Local businesses in {name}</h1>
      <p className="lead" style={{ marginTop: 0 }}>{entries.length} {entries.length === 1 ? "business" : "businesses"} listed in {city.city}{cats.length ? `, across ${cats.length} ${cats.length === 1 ? "category" : "categories"}` : ""}.</p>
      <DirectorySearch cities={index.cities} city={city.slug} />

      {cats.length > 0 && (
        <>
          <h2 className="dir-h2 mt-lg">Categories in {city.city}</h2>
          <CategoryTiles categories={cats} citySlug={city.slug} />
        </>
      )}

      {cats.map((c) => {
        const list = entries.filter((e) => e.category === c.slug);
        return (
          <section key={c.slug} className="mt-lg">
            <div className="row between">
              <h2 className="dir-h2">{c.plural} in {city.city}</h2>
              <Link href={`${path}/${c.slug}`} className="pub-link small">See all {list.length} <Icon name="arrow" size={14} /></Link>
            </div>
            <EntryGrid entries={list.slice(0, 6)} showCity={false} />
          </section>
        );
      })}

      {entries.some((e) => !e.category) && (
        <section className="mt-lg">
          <h2 className="dir-h2">More businesses in {city.city}</h2>
          <EntryGrid entries={entries.filter((e) => !e.category)} showCity={false} />
        </section>
      )}

      {others.length > 0 && (
        <section className="mt-lg">
          <h2 className="dir-h2">Nearby cities</h2>
          <div className="dir-cities">{others.map((c) => <Link key={c.slug} href={`/business/directory/${c.slug}`} className="tag">{cityLabel(c.city, c.state)} · {c.count}</Link>)}</div>
        </section>
      )}
      <div className="mt-lg"><OwnerCallout /></div>
    </main>
  );
}
