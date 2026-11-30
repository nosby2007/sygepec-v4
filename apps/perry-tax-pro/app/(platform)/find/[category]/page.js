import { notFound } from "next/navigation";
import { FindListing } from "@/components/FindListing";
import { publishedBusinesses } from "@/lib/business-booking";
import { findPage, pageCopy } from "@/lib/find";

export const dynamic = "force-dynamic";

// One service across every town, for example /find/box-braids. Exists only while at
// least one listed business offers it.
async function load(params) {
  const { category } = await params;
  const page = findPage(await publishedBusinesses(), category);
  return page ? { page, copy: pageCopy(page), path: `/find/${page.category.slug}` } : null;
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

export default async function CategoryPage({ params }) {
  const data = await load(params);
  if (!data) notFound();
  return <FindListing {...data} />;
}
