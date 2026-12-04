import Link from "next/link";
import { redirect } from "next/navigation";
import { getFirebaseSession } from "@/lib/auth";
import { isGeneralAdmin } from "@/lib/staff";
import { listCollections } from "@/lib/directory-promo";
import { categoryOf, collectionActive } from "@/lib/directory-shared";
import Icon from "@/components/Icon";
import { Empty, PageHead } from "@/components/ui";

export const metadata = { title: "Directory collections" };

export default async function CollectionsPage() {
  const session = await getFirebaseSession();
  if (!await isGeneralAdmin(session)) redirect("/admin/my-work");
  const rows = await listCollections();
  return (
    <>
      <PageHead kicker="Business directory" icon="layers" title="Seasonal collections" desc="Themed pages that group businesses by category (Back-to-school braids, Tax season, Holiday gifts). Active collections show on the directory home and in the sitemap.">
        <Link href="/admin/directory" className="btn btn-ghost"><Icon name="store" size={16} /> Listings</Link>
        <Link href="/admin/directory/collections/new" className="btn btn-primary"><Icon name="plus" size={16} /> New collection</Link>
      </PageHead>
      <div className="card">
        {!rows.length ? <Empty icon="layers" title="No collections yet">Create one for the next season or local event.</Empty> : (
          <div className="stack-sm">
            {rows.map((c) => (
              <Link key={c.slug} href={`/admin/directory/collections/${c.slug}`} className="list-item clickable" style={{ color: "inherit" }}>
                <div style={{ minWidth: 0 }}>
                  <b>{c.title}</b>
                  <div className="hint truncate">{(c.categories || []).map((s) => categoryOf(s)?.label).filter(Boolean).join(", ")}{c.startsOn || c.endsOn ? ` · ${c.startsOn || "…"} → ${c.endsOn || "…"}` : ""}</div>
                </div>
                <span className={`badge ${collectionActive(c) ? "s-PUBLISHED" : "s-DRAFT"}`}>{collectionActive(c) ? "live" : c.status === "PUBLISHED" ? "scheduled / ended" : "draft"}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}