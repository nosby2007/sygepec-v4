import { notFound } from "next/navigation";
import { FindListing } from "@/components/FindListing";
import { publishedBusinesses } from "@/lib/business-booking";
import { findPage, pageCopy } from "@/lib/find";

export const dynamic = "force-dynamic";

// One service in one town, for example /find/box-braids/perry-ga: the page that answers
// a local search such as "box braids Perry GA". Exists only while at least one listed
// business there offers it.
async function load(params) {
  const { category, city } = await params;
  const page = findPage(await publishedBusinesses(), category, city);
  return page ? { page, copy: pageCopy(page), path: `/find/${page.category.slug}/${page.city.slug}` } : null;
}

export async function generateMetadata({ params }) {
  const data = await load(params);
  if (!data) return { title: "Not found", robots: { index: false } };
  return {
    title: { absolute: `${data.copy.metaTitle} | InnovaCare` },
    description: data.copy.description,
    alternates: { canonical: data.path },
    openGraph: { title: data.copy.title, description: data.copy.description, url: data.path, type: "website" },
  };
}

export default async function CityPage({ params }) {
  const data = await load(params);
  if (!data) notFound();
  return <FindListing {...data} />;
}
