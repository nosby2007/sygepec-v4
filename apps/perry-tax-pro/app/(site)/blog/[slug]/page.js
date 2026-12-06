import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import { PostArticle } from "@/components/CmsViews";
import { mediaUrl } from "@/lib/business-display";
import { publicEntry } from "@/lib/cms";
import { pageMeta, breadcrumb, ORG_ID, TAX_ID } from "@/lib/seo-schema";
import SchemaGraph from "@/components/SchemaGraph";


const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";

export async function generateMetadata({ params }) {
  const entry = await publicEntry("POST", (await params).slug);
  if (!entry) return { title: "Article not found", robots: { index: false } };
  const cover = entry.imagePath ? mediaUrl(entry.imagePath) : "/photos/paperwork.jpg";
  return pageMeta({
    title: entry.title, description: entry.summary, path: `/blog/${entry.slug}`, image: cover, imageAlt: entry.title, type: "article",
    openGraph: { publishedTime: entry.publishedAt || undefined, modifiedTime: entry.updatedAt || undefined, authors: [entry.fields?.author || "InnovaCare Tax"], section: "Taxes" },
  });
}

export default async function PostPage({ params }) {
  const entry = await publicEntry("POST", (await params).slug);
  if (!entry) notFound();
  const url = new URL(`/blog/${entry.slug}`, SITE).toString();
  const jsonLd = {
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    mainEntityOfPage: url,
    inLanguage: "en-US",
    isPartOf: { "@id": new URL("/blog#webpage", SITE).toString() },
    headline: entry.title,
    description: entry.summary,
    datePublished: entry.publishedAt || new Date(entry.visibleFrom).toISOString(),
    dateModified: entry.updatedAt,
    url: new URL(`/blog/${entry.slug}`, SITE).toString(),
    image: new URL(entry.imagePath ? mediaUrl(entry.imagePath) : "/photos/paperwork.jpg", SITE).toString(),
    publisher: { "@id": ORG_ID },
    // A named author when the article has one, otherwise the tax practice that wrote it.
    author: entry.fields?.author ? { "@type": "Person", name: entry.fields.author, worksFor: { "@id": TAX_ID } } : { "@type": "Organization", "@id": TAX_ID, name: "InnovaCare Tax", url: new URL("/tax", SITE).toString() },
  };
  return (
    <main className="section container" style={{ paddingTop: 40 }}>
      <SchemaGraph nodes={[jsonLd, breadcrumb([["Home", "/"], ["Blog", "/blog"], [entry.title, `/blog/${entry.slug}`]])]} />
      <Link href="/blog" className="small muted row nowrap" style={{ marginBottom: 12 }}><Icon name="back" size={14} /> All articles</Link>
      <PostArticle entry={entry} />
    </main>
  );
}
