import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getFirebaseSession } from "@/lib/auth";
import { isGeneralAdmin } from "@/lib/staff";
import { getListing } from "@/lib/directory";
import Icon from "@/components/Icon";
import { PageHead } from "@/components/ui";
import ListingEditor from "../ListingEditor";
import { ReleaseButton } from "../DirectoryActions";

export const metadata = { title: "Edit a directory listing" };

export default async function EditListingPage({ params }) {
  const session = await getFirebaseSession();
  if (!await isGeneralAdmin(session)) redirect("/admin/my-work");
  const listing = await getListing(session, (await params).slug);
  if (!listing) notFound();
  const { id, updateTime, ...initial } = listing;
  return (
    <>
      <PageHead kicker="Business directory" icon="store" title={listing.name} desc={`Added ${listing.createdAt ? new Date(listing.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : ""} · ${listing.claimStatus === "CLAIMED" ? "claimed" : "unclaimed"}`}>
        {listing.status === "PUBLISHED" && <Link href={`/business/directory/listing/${listing.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost"><Icon name="eye" size={16} /> Public page</Link>}
      </PageHead>
      {listing.claimStatus === "CLAIMED" && (
        <div className="alert alert-info row between" style={{ alignItems: "center" }}>
          <span className="small"><Icon name="shield" size={14} /> Claimed {listing.claimedAt ? new Date(listing.claimedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : ""} by workspace <code>{listing.linkedBusinessId}</code>{listing.claimedVia ? ` (${listing.claimedVia === "SMS" ? "code to the business phone" : "proof reviewed"})` : ""}.</span>
          <ReleaseButton slug={listing.slug} name={listing.name} />
        </div>
      )}
      <ListingEditor initial={initial} />
    </>
  );
}
