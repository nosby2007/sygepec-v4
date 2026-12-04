import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/Icon";
import ProductCard from "./ProductCard";
import { visibleProducts } from "@/lib/platform-visibility";
import { CategoryTiles, DirectorySearch } from "@/components/Directory";
import { directoryEntries } from "@/lib/directory";
import { HOME_CITY, directoryIndex } from "@/lib/directory-shared";

// Tax leads the home page title and description: it is what most visitors search for.
// Brand first, so it does not compete with /tax for the same search.
const HOME_TITLE = "InnovaCare Tax & Software | Tax Preparation in Perry, GA & Online";
const HOME_DESCRIPTION = "InnovaCare prepares individual, family, self-employed and small business tax returns in Perry, Georgia and online, with federal and Georgia e-file and a secure portal. Also: training, compliance and software for care organizations.";

export const metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { url: "/", title: HOME_TITLE, description: HOME_DESCRIPTION, images: [{ url: "/photos/consult.jpg", alt: "A tax preparer reviewing a return with a client" }] },
  twitter: { card: "summary_large_image", title: HOME_TITLE, description: HOME_DESCRIPTION, images: ["/photos/consult.jpg"] },
};

export const dynamic = "force-dynamic";

export default async function PlatformHome() {
  const [list, entries] = await Promise.all([visibleProducts(), directoryEntries().catch(() => [])]);
  const index = directoryIndex(entries);
  const find = list.some((p) => p.key === "services");
  return (
    <main>
      <section className="plat-hero plat-home-hero">
        <div className="container plat-hero-grid">
          <div className="plat-hero-copy">
            <span className="eyebrow">InnovaCare Software</span>
            <h1>One platform for the work that keeps people cared for.</h1>
            <p>Taxes, training, compliance and software for care organizations and small businesses. Choose where you want to go.</p>
            <div className="row">
              <a href="#products" className="btn btn-primary btn-lg">See our products</a>
              {find ? <Link href="/find" className="btn btn-light btn-lg"><Icon name="search" size={18} /> Find a service</Link> : <Link href="/software" className="btn btn-light btn-lg">Software services</Link>}
            </div>
          </div>
          <figure className="plat-hero-media">
            <Image src="/photos/software/hero.jpg" alt="A modern digital workspace representing InnovaCare Software products" fill priority sizes="(max-width: 900px) 100vw, 44vw" />
            <figcaption>Connected software for care teams and growing businesses.</figcaption>
          </figure>
        </div>
      </section>
      <section className="section container" id="products">
        <div className="plat-head">
          <h2>Our products</h2>
          <p className="muted">Each one opens its own space. You can move between them from the menu at the top.</p>
        </div>
        <div className="plat-grid">
          {list.map((p) => <div key={p.key} id={p.key} className="plat-anchor"><ProductCard product={p} id={`product-${p.key}`} /></div>)}
        </div>
      </section>
      {entries.length > 0 && (
        <section className="section container" id="local-directory">
          <div className="plat-head">
            <h2>Local businesses in Perry</h2>
            <p className="muted">{entries.length} businesses from Perry to Warner Robins: find one near you, call or book online.</p>
          </div>
          <DirectorySearch cities={index.cities} />
          <div className="mt"><CategoryTiles categories={index.categories.slice(0, 12)} citySlug={HOME_CITY.slug} pairs={index.pairs} /></div>
          <p className="mt"><Link href="/business/directory" className="pub-link">Open the business directory <Icon name="arrow" size={16} /></Link></p>
        </section>
      )}
    </main>
  );
}
