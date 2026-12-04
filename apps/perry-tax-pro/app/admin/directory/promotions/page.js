import Link from "next/link";
import { redirect } from "next/navigation";
import { getFirebaseSession } from "@/lib/auth";
import { isGeneralAdmin } from "@/lib/staff";
import { directoryEntries, promotionsMap } from "@/lib/directory";
import { categoryOf, cityLabel } from "@/lib/directory-shared";
import Icon from "@/components/Icon";
import { Empty, PageHead } from "@/components/ui";
import { PromotionControls } from "../DirectoryActions";

export const metadata = { title: "Directory promotion" };

export default async function PromotionsPage({ searchParams }) {
  const session = await getFirebaseSession();
  if (!await isGeneralAdmin(session)) redirect("/admin/my-work");
  const [entries, promos] = await Promise.all([directoryEntries(), promotionsMap()]);
  const q = String((await searchParams)?.q || "").trim().toLowerCase().slice(0, 60);
  const shown = (q ? entries.filter((e) => `${e.name} ${e.city}`.toLowerCase().includes(q)) : entries)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.verified) - Number(a.verified) || a.name.localeCompare(b.name));
  return (
    <>
      <PageHead kicker="Business directory" icon="sparkle" title="Featured & verified" desc="Featured businesses show in a labelled row at the top of the directory, until the date you set; they never change the order of regular results. Verified shows a badge: use it only after checking the business (claims that pass set it on their own).">
        <Link href="/admin/directory" className="btn btn-ghost"><Icon name="store" size={16} /> Listings</Link>
      </PageHead>
      <div className="row"><span className="pill info">{entries.filter((e) => e.featured).length} featured now</span><span className="pill">{entries.filter((e) => e.verified).length} verified</span></div>
      <form className="row mt" role="search">
        <div className="input-icon" style={{ flex: "1 1 260px", maxWidth: 420 }}><Icon name="search" size={15} /><input name="q" className="input" placeholder="Search businesses" defaultValue={q} aria-label="Search businesses" /></div>
        <button className="btn btn-ghost">Search</button>
      </form>
      <div className="card mt">
        {!shown.length ? <Empty icon="store" title="Nothing to show">Published workspaces and listings appear here.</Empty> : (
          <div className="stack-sm">
            {shown.map((e) => (
              <div key={e.key} className="list-item" style={{ flexWrap: "wrap", gap: 12 }}>
                <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                  <b><Link href={e.href} target="_blank" rel="noopener noreferrer">{e.name}</Link></b>
                  <div className="hint truncate">{[e.kind === "business" ? "Workspace" : "Listing", categoryOf(e.category)?.label, cityLabel(e.city, e.state)].filter(Boolean).join(" · ")}</div>
                </div>
                <PromotionControls entryKey={e.key} initial={promos[e.key] || null} />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}