import Link from "next/link";
import Icon from "@/components/Icon";
import ProductCard from "./ProductCard";
import { visibleProducts } from "@/lib/platform-visibility";
import PlaceCards from "@/components/find/PlaceCards";
import SearchForm from "@/components/find/SearchForm";
import HeroPhoto from "@/components/find/HeroPhoto";
import Shortcuts from "@/components/find/Shortcuts";
import { openBusinesses } from "@/lib/business-booking";
import { directoryEntries } from "@/lib/directory";
import { cityNames, exploreList } from "@/lib/explore";

// Tax leads the home page title and description: it is what most visitors search for.
// Brand first, so it does not compete with /tax for the same search.
const HOME_TITLE = "InnovaCare: Tax Preparation & Business Software, Perry GA";
const HOME_DESCRIPTION = "Tax preparation in Perry, GA and online, plus InnovaBook, the booking and payments app for local businesses. Federal and Georgia e-file, secure portal.";

export const metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { url: "/", title: HOME_TITLE, description: HOME_DESCRIPTION, images: [{ url: "/photos/consult.jpg", alt: "A tax preparer reviewing a return with a client" }] },
  twitter: { card: "summary_large_image", title: HOME_TITLE, description: HOME_DESCRIPTION, images: ["/photos/consult.jpg"] },
};

export const dynamic = "force-dynamic";

const ON_HOME = 6;

// The home page opens on the service search; InnovaCare's own products come after it.
export default async function PlatformHome() {
  const [list, entries, open] = await Promise.all([visibleProducts(), directoryEntries().catch(() => []), openBusinesses().catch(() => [])]);
  // Same order as the directory (merit, never payment).
  const rank = new Map(entries.map((e, i) => [e.id, i]));
  const ranked = [...open].sort((a, b) => (rank.get(a.businessId) ?? Infinity) - (rank.get(b.businessId) ?? Infinity));
  const local = await exploreList(ranked, { country: "ALL" });
  const products = list.filter((p) => p.key !== "services");
  return (
    <main>
      <section className="plat-hero find-hero">
        <HeroPhoto />
        <div className="container">
          <h1>What do you need today?</h1>
          <p>Find a local business, see its prices and book a time online.</p>
          {list.some((p) => p.key === "services")
            ? <><SearchForm cities={cityNames(open)} /><Shortcuts show={local.shortcuts} /></>
            : <Link href="/business" className="btn btn-primary btn-lg">List your business</Link>}
        </div>
      </section>
      {local.items.length > 0 && (
        <section className="section container find-section">
          <div className="find-head">
            <h2>Book with a local business</h2>
            <div className="find-tools">
              {local.items.length > ON_HOME && <Link href="/find">See all {local.items.length}</Link>}
              <Link href="/business/directory">Browse the directory</Link>
            </div>
          </div>
          <PlaceCards items={local.items.slice(0, ON_HOME)} />
        </section>
      )}
      <section className="find-owner">
        <div className="container">
          <div>
            <h2>Run a business?</h2>
            <p>Get your own page, take bookings and card payments, and keep your books with InnovaBook.</p>
          </div>
          <Link href="/business" className="btn btn-primary btn-lg"><Icon name="store" size={18} /> List your business</Link>
        </div>
      </section>
      <section className="section container" id="products">
        <div className="plat-head">
          <h2>More from InnovaCare Software</h2>
          <p className="muted">Taxes, training, compliance and software for care teams and small businesses.</p>
        </div>
        <div className="plat-grid find-products">
          {products.map((p) => <div key={p.key} id={p.key} className="plat-anchor"><ProductCard product={p} id={`product-${p.key}`} /></div>)}
        </div>
      </section>
    </main>
  );
}
