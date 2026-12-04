import Link from "next/link";
import { redirect } from "next/navigation";
import { getFirebaseSession } from "@/lib/auth";
import { isGeneralAdmin } from "@/lib/staff";
import { listAllListings } from "@/lib/directory";
import { publishedBusinesses } from "@/lib/business-booking";
import { categoryOf, cityLabel } from "@/lib/directory-shared";
import Icon from "@/components/Icon";
import { Empty, PageHead } from "@/components/ui";

export const metadata = { title: "Business directory" };

export default async function AdminDirectoryPage({ searchParams }) {
  const session = await getFirebaseSession();
  if (!await isGeneralAdmin(session)) redirect("/admin/my-work");
  const sp = await searchParams;
  const [listings, profiles] = await Promise.all([listAllListings(session), publishedBusinesses()]);
  const q = String(sp?.q || "").trim().toLowerCase().slice(0, 60);
  const shown = q ? listings.filter((l) => `${l.name} ${l.city} ${l.category}`.toLowerCase().includes(q)) : listings;
  const published = listings.filter((l) => l.status === "PUBLISHED").length;
  const noCategory = profiles.filter((p) => !p.category).length;

  return (
    <>
      <PageHead kicker="Website" icon="store" title="Business directory" desc="Listings you add appear in the public directory as unclaimed pages until their owner claims them. Business workspaces appear on their own once published.">
        <Link href="/business/directory" className="btn btn-ghost" target="_blank" rel="noopener noreferrer"><Icon name="eye" size={16} /> View directory</Link>
        <Link href="/admin/directory/claims" className="btn btn-ghost"><Icon name="shield" size={16} /> Claims</Link>
        <Link href="/admin/directory/promotions" className="btn btn-ghost"><Icon name="sparkle" size={16} /> Featured</Link>
        <Link href="/admin/directory/collections" className="btn btn-ghost"><Icon name="layers" size={16} /> Collections</Link>
        <Link href="/admin/directory/new" className="btn btn-primary" id="dir-new"><Icon name="plus" size={16} /> Add listing</Link>
      </PageHead>
      {sp?.saved && <div className="alert alert-success"><Icon name="check" size={16} /><span>Saved. <Link href={`/business/directory/listing/${encodeURIComponent(sp.saved)}`} target="_blank" rel="noopener noreferrer">Open the public page</Link></span></div>}
      <div className="row">
        <span className="pill info">{listings.length} listings · {published} published</span>
        <span className="pill">{profiles.length} business workspaces</span>
        {noCategory > 0 && <span className="pill warn">{noCategory} workspace{noCategory === 1 ? "" : "s"} without a category (only in search and city pages)</span>}
      </div>
      <form className="row mt" role="search">
        <div className="input-icon" style={{ flex: "1 1 260px", maxWidth: 420 }}><Icon name="search" size={15} /><input name="q" className="input" placeholder="Search listings" defaultValue={q} aria-label="Search listings" /></div>
        <button className="btn btn-ghost">Search</button>
      </form>
      <div className="card mt">
        {shown.length === 0 ? (
          <Empty icon="store" title={q ? "No matches" : "No listings yet"}>{q ? "Try another name or city." : "Add the businesses of Perry and nearby cities from public facts. Each one gets its own page and a Claim button."}</Empty>
        ) : (
          <div className="stack-sm">
            {shown.map((l) => (
              <Link key={l.slug} href={`/admin/directory/${l.slug}`} className="list-item clickable" style={{ color: "inherit" }}>
                <div style={{ minWidth: 0 }}>
                  <b>{l.name}</b>
                  <div className="hint truncate">{[categoryOf(l.category)?.label, cityLabel(l.city, l.state), l.phone].filter(Boolean).join(" · ")}</div>
                </div>
                <div className="row nowrap">
                  <span className={`badge ${l.claimStatus === "CLAIMED" ? "s-PUBLISHED" : ""}`}>{l.claimStatus === "CLAIMED" ? "claimed" : "unclaimed"}</span>
                  <span className={`badge s-${l.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT"}`}>{l.status.toLowerCase()}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
      <p className="hint mt">Owners claim listings from the listing page; claims that need a review wait in <Link href="/admin/directory/claims">Claims</Link>. Removal requests arrive in <Link href="/admin/content/messages">Website messages</Link> under &quot;List my business&quot;.</p>
    </>
  );
}
