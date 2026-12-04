import { getFirebaseSession, requireBusinessClient } from "@/lib/auth";
import { getOwnProfile } from "@/lib/business-booking";
import { getDocument } from "@/lib/firebase";
import { listPortfolio } from "@/lib/portfolio";
import { serviceToken } from "@/lib/service-identity";
import { ownedListings } from "@/lib/directory-claims";
import { hasSmsConsent } from "@/lib/sms-consent";
import { PageHead } from "@/components/ui";
import BusinessDetails from "@/components/business/BusinessDetails";
import WorkGallery from "@/components/business/WorkGallery";
import BusinessProfileForm from "./BusinessProfileForm";

export const metadata = { title: "Public page & booking" };

function details(row) {
  if (!row) return null;
  const { id: _i, createTime: _c, updateTime: _u, ...data } = row;
  return data;
}

export default async function Page() {
  await requireBusinessClient();
  const session = await getFirebaseSession();
  const [profile, photos, registration, owned] = await Promise.all([
    getOwnProfile(session),
    listPortfolio(session.uid, session.idToken),
    // Server-only record: read with the server identity, for the signed-in owner only.
    serviceToken().then((t) => getDocument(`bizRegistrations/${session.uid}`, t)).catch(() => null),
    ownedListings(session),
  ]);
  // A first profile starts from the listing the owner just claimed.
  const listing = !profile && owned[0];
  const prefill = listing ? {
    name: listing.name, slug: String(listing.slug).slice(0, 40).replace(/-+$/, ""), tagline: listing.tagline || "", category: listing.category || "", description: listing.description || "",
    phone: listing.phone || "", address: listing.address || "", city: listing.city || "", state: listing.state || "", zip: listing.zip || "", website: String(listing.website || "").startsWith("https://") ? listing.website : "",
  } : null;
  return (
    <>
      <PageHead kicker="Business" icon="megaphone" title="Public page & online booking" desc="Your profile, photos of your work, opening hours and booking rules. Nothing is public until you publish." />
      <div className="stack" style={{ gap: 24 }}>
        {prefill && <div className="alert alert-info"><span className="small">We filled in the details from your claimed listing <b>{listing.name}</b>. Check them, add your hours and photos, then publish: your page replaces the listing in the directory.</span></div>}
        <BusinessProfileForm initial={profile} prefill={prefill} smsAlerts={profile?.phone ? await hasSmsConsent(profile.phone, `owner_${session.uid}`) : false} />
        <WorkGallery initial={photos} publicUrl={profile?.status === "PUBLISHED" ? `/business/${profile.slug}` : null} />
        <BusinessDetails initial={details(registration)} />
      </div>
    </>
  );
}
