import { notFound } from "next/navigation";
import { publishedBusinesses } from "@/lib/business-booking";
import { cityNames, exploreList } from "@/lib/explore";
import FindResults from "@/components/find/FindResults";
import HeroPhoto from "@/components/find/HeroPhoto";
import SearchForm from "@/components/find/SearchForm";
import Shortcuts from "@/components/find/Shortcuts";

const TITLE = "Find your service | InnovaCare Software";
const DESCRIPTION = "Search local providers for travel, braids, doctors, wound care, lawn mowing and more, and book online.";
const PHOTO = { url: "/photos/shop.jpg", alt: "A client paying at the front desk of a hair salon" };

export const metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/find" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/find", siteName: "InnovaCare Software", type: "website", locale: "en_US", images: [PHOTO] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [PHOTO] },
};

export const dynamic = "force-dynamic";

const text = (value) => String((Array.isArray(value) ? value[0] : value) || "").trim().slice(0, 60);

export default async function FindPage({ searchParams }) {
  const params = await searchParams;
  const [q, city] = [text(params?.q), text(params?.city)];
  const all = await publishedBusinesses();
  // Hidden until the first provider is published, so visitors never land on an empty list.
  if (all.length === 0) notFound();
  const initial = await exploreList(all, { country: "ALL", q, city });
  return (
    <main>
      <section className="plat-hero plat-hero-sm find-photo">
        <HeroPhoto />
        <div className="container">
          <h1>Find your service</h1>
          <SearchForm key={`${q}|${city}`} q={q} city={city} cities={cityNames(all)} near={false} />
        </div>
      </section>
      <section className="section container find-section">
        <Shortcuts show={initial.shortcuts} current={q} />
        <FindResults key={`${q}|${city}`} initial={initial} q={q} city={city} />
      </section>
    </main>
  );
}
