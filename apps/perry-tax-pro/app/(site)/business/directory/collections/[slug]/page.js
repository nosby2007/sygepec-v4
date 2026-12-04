import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty } from "@/components/ui";
import { Breadcrumbs, EntryGrid, JsonLd, OwnerCallout, absolute } from "@/components/Directory";
import { directoryEntries } from "@/lib/directory";
import { getCollection } from "@/lib/directory-promo";
import { collectionActive, collectionEntries } from "@/lib/directory-shared";

// A seasonal page the directory team builds from categories (and optionally a city). It
// lists every matching business in the usual order; only live (published, in date) ones show.

async function load(slug) {
  const c = await getCollection(slug);
  return c && collectionActive(c) ? c : null;
}

export async function generateMetadata({ params }) {
  const c = await load((await params).slug);
  if (!c) return { title: "Collection not found", robots: { index: false } };
  const path = `/business/directory/collections/${c.slug}`;
  const description = c.intro || `${c.title}: local businesses in Middle Georgia.`;
  return { title: c.title, description, alternates: { canonical: path }, openGraph: { title: c.title, description, url: path, type: "website" } };
}

export default async function CollectionPage({ params }) {
  const c = await load((await params).slug);
  if (!c) notFound();
  const entries = collectionEntries(c, await directoryEntries());
  const path = `/business/directory/collections/${c.slug}`;
  return (
    <main className="section container dir-page">
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "ItemList", name: c.title, url: absolute(path),
        itemListElement: entries.slice(0, 50).map((e, i) => ({ "@type": "ListItem", position: i + 1, name: e.name, url: absolute(e.href) })),
      }} />
      <Breadcrumbs items={[{ name: "Directory", href: "/business/directory" }, { name: c.title, href: path }]} />
      <span className="kicker">This season</span>
      <h1 className="dir-h1">{c.title}</h1>
      {c.intro && <p className="lead" style={{ maxWidth: 760 }}>{c.intro}</p>}
      <p className="small muted">{entries.length} {entries.length === 1 ? "business" : "businesses"}</p>
      {entries.length ? <EntryGrid entries={entries} /> : <div className="card"><Empty icon="store" title="Nothing listed yet">Check back soon, or <Link href="/business/directory">browse the directory</Link>.</Empty></div>}
      <div className="mt-lg"><OwnerCallout /></div>
    </main>
  );
}