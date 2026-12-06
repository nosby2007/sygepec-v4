import { pageMeta, breadcrumb, webPage, ORG_ID } from "@/lib/seo-schema";
import SchemaGraph from "@/components/SchemaGraph";
import { PageHero, PostCard } from "@/components/CmsViews";
import { Empty } from "@/components/ui";
import { publicEntries } from "@/lib/cms";

const TITLE = "Tax Tips & Guides";
const DESCRIPTION = "Plain-language guides on tax credits, deductions, self-employment taxes, IRS letters and filing deadlines, from the InnovaCare Tax team in Perry, GA.";
export const metadata = pageMeta({ title: TITLE, description: DESCRIPTION, path: "/blog", image: "/photos/paperwork.jpg", imageAlt: "Tax forms on a desk" });
const SCHEMA = [webPage("Blog", { path: "/blog", name: "InnovaCare Tax blog", description: DESCRIPTION, extra: { publisher: { "@id": ORG_ID } } }), breadcrumb([["Home", "/"], ["Blog", "/blog"]])];

export default async function BlogPage() {
  const posts = (await publicEntries("POST")).sort((a, b) => b.visibleFrom - a.visibleFrom);
  return (
    <main className="section container" style={{ paddingTop: 48 }}>
      <SchemaGraph nodes={SCHEMA} />
      <PageHero eyebrow="Blog" title="Tax guides and tips" summary="Plain-language explanations to help you prepare." />
      {posts.length === 0
        ? <div className="card"><Empty icon="book" title="No articles yet">Check back soon.</Empty></div>
        : <div className="grid-3">{posts.map((p) => <PostCard key={p.id} entry={p} />)}</div>}
    </main>
  );
}
