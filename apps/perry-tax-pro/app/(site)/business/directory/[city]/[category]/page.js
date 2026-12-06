import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, EntryGrid, JsonLd, OwnerCallout, absolute } from "@/components/Directory";
import { directoryEntries } from "@/lib/directory";
import { categoryFaq, categoryOf, cityLabel, directoryIndex } from "@/lib/directory-shared";

// The pages people search for: "hair braiding in Perry, GA" (/business/directory/perry-ga/hair-braiding).
// Only pairs with at least one business exist, so no empty page is ever indexed.
async function load(citySlug, categorySlug) {
  const cat = categoryOf(categorySlug);
  if (!cat) return null;
  const all = await directoryEntries();
  const index = directoryIndex(all);
  const city = index.cities.find((c) => c.slug === citySlug);
  const entries = all.filter((e) => e.citySlug === citySlug && e.category === cat.slug);
  if (!city || !entries.length) return null;
  return { index, city, cat, entries, name: cityLabel(city.city, city.state) };
}

export async function generateMetadata({ params }) {
  const p = await params;
  const data = await load(p.city, p.category);
  if (!data) return { title: "Not found", robots: { index: false } };
  const { cat, name, entries } = data;
  const title = `${cat.plural} in ${name}`;
  const booking = entries.filter((e) => e.publicBooking).length;
  const description = `${entries.length} ${cat.plural.toLowerCase()} in ${name}${booking ? `, ${booking} with online booking` : ""}. Compare, call or book: ${entries.slice(0, 3).map((e) => e.name).join(", ")}.`;
  const path = `/business/directory/${data.city.slug}/${cat.slug}`;
  return { title, description: description.slice(0, 300), alternates: { canonical: path }, openGraph: { title, description, url: path, type: "website", images: [{ url: "/photos/owner.jpg", alt: "A local business owner in Middle Georgia" }] }, twitter: { card: "summary_large_image", title, description, images: ["/photos/owner.jpg"] } };
}

export default async function CityCategoryPage({ params }) {
  const p = await params;
  const data = await load(p.city, p.category);
  if (!data) notFound();
  const { index, city, cat, entries, name } = data;
  const path = `/business/directory/${city.slug}/${cat.slug}`;
  const faq = categoryFaq(cat.slug, name, entries);
  const related = index.pairs.filter((x) => x.city === city.slug && x.category !== cat.slug).map((x) => categoryOf(x.category));
  const elsewhere = index.pairs.filter((x) => x.category === cat.slug && x.city !== city.slug).map((x) => index.cities.find((c) => c.slug === x.city)).filter(Boolean);

  return (
    <main className="section container dir-page">
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "ItemList", name: `${cat.plural} in ${name}`, url: absolute(path),
        itemListElement: entries.map((e, i) => ({ "@type": "ListItem", position: i + 1, name: e.name, url: absolute(e.href) })),
      }} />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      }} />
      <Breadcrumbs items={[{ name: "Directory", href: "/business/directory" }, { name, href: `/business/directory/${city.slug}` }, { name: cat.label, href: path }]} />
      <h1 className="dir-h1">{cat.plural} in {name}</h1>
      <p className="lead" style={{ marginTop: 0 }}>{entries.length} local {entries.length === 1 ? "business" : "businesses"} for {cat.label.toLowerCase()} in {city.city}. Businesses that take bookings online are shown first.</p>

      <EntryGrid entries={entries} showCity={false} />

      <section className="mt-lg dir-faq">
        <h2 className="dir-h2">Questions about {cat.label.toLowerCase()} in {city.city}</h2>
        {faq.map((f) => (
          <details key={f.q} className="card">
            <summary><b>{f.q}</b></summary>
            <p className="small" style={{ marginBottom: 0 }}>{f.a}</p>
          </details>
        ))}
      </section>

      {(related.length > 0 || elsewhere.length > 0) && (
        <section className="mt-lg grid-2">
          {related.length > 0 && (
            <div>
              <h2 className="dir-h2">More in {city.city}</h2>
              <div className="dir-cities">{related.map((c) => <Link key={c.slug} href={`/business/directory/${city.slug}/${c.slug}`} className="tag">{c.label}</Link>)}</div>
            </div>
          )}
          {elsewhere.length > 0 && (
            <div>
              <h2 className="dir-h2">{cat.plural} nearby</h2>
              <div className="dir-cities">{elsewhere.map((c) => <Link key={c.slug} href={`/business/directory/${c.slug}/${cat.slug}`} className="tag">{cityLabel(c.city, c.state)}</Link>)}</div>
            </div>
          )}
        </section>
      )}
      <div className="mt-lg"><OwnerCallout /></div>
    </main>
  );
}
