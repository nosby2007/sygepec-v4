import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import { ServiceArticle } from "@/components/CmsViews";
import { mediaUrl } from "@/lib/business-display";
import { publicEntry } from "@/lib/cms";
import { abs } from "@/lib/tax-seo";
import { pageMeta, breadcrumb, TAX_ID } from "@/lib/seo-schema";
import SchemaGraph from "@/components/SchemaGraph";


export async function generateMetadata({ params }) {
  const entry = await publicEntry("SERVICE", (await params).slug);
  if (!entry) return { title: "Service not found", robots: { index: false } };
  const cover = entry.imagePath ? mediaUrl(entry.imagePath) : "/photos/family.jpg";
  return pageMeta({ title: `${entry.title} in Perry, GA`, description: entry.summary, path: `/services/${entry.slug}`, image: cover, imageAlt: entry.title });
}

export default async function ServicePage({ params }) {
  const entry = await publicEntry("SERVICE", (await params).slug);
  if (!entry) notFound();
  const faqs = entry.fields?.faqs || [];
  // FAQ structured data uses exactly the questions and answers shown on the page.
  const path = `/services/${entry.slug}`;
  const nodes = [
    { "@type": "Service", "@id": abs(`${path}#service`), name: entry.title, serviceType: "Tax preparation", description: entry.summary, url: abs(path), provider: { "@id": TAX_ID }, areaServed: [{ "@type": "City", name: "Perry, GA" }, { "@type": "State", name: "Georgia" }], ...(entry.imagePath ? { image: abs(mediaUrl(entry.imagePath)) } : {}) },
    breadcrumb([["Home", "/"], ["Tax services", "/services"], [entry.title, path]]),
    faqs.length ? { "@type": "FAQPage", "@id": abs(`${path}#faq`), mainEntity: faqs.map((q) => ({ "@type": "Question", name: q.q, acceptedAnswer: { "@type": "Answer", text: q.a } })) } : null,
  ];
  return (
    <main className="section container" style={{ paddingTop: 40 }}>
      <SchemaGraph nodes={nodes} />
      <Link href="/services" className="small muted row nowrap" style={{ marginBottom: 12 }}><Icon name="back" size={14} /> All services</Link>
      <ServiceArticle entry={entry} />
    </main>
  );
}
