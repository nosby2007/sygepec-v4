import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/Icon";
import ProductCard from "./ProductCard";
import { visibleProducts } from "@/lib/platform-visibility";

export const metadata = {
  title: { absolute: "InnovaCare Software | Tax, training, compliance, EHR and services" },
  description: "InnovaCare Software brings together InnovaTax, InnovaCare Training, compliance tools, electronic health records and a search for local services.",
  alternates: { canonical: "/" },
  openGraph: { images: [{ url: "/photos/software/hero.jpg", alt: "InnovaCare Software digital platform" }] },
  // Without this the home page inherited the InnovaCare Tax twitter card from the root layout.
  twitter: {
    card: "summary_large_image",
    title: "InnovaCare Software | Tax, training, compliance, EHR and services",
    description: "InnovaCare Software brings together InnovaTax, InnovaCare Training, compliance tools, electronic health records and a search for local services.",
    images: ["/photos/software/hero.jpg"],
  },
};

export const dynamic = "force-dynamic";

export default async function PlatformHome() {
  const list = await visibleProducts();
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
    </main>
  );
}
