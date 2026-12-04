import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import { Breadcrumbs } from "@/components/Directory";
import { getFirebaseSession, hasBusinessAccess } from "@/lib/auth";
import { publicListing } from "@/lib/directory";
import { myClaim, smsTarget } from "@/lib/directory-claims";
import { cityLabel } from "@/lib/directory-shared";
import ClaimForm from "./ClaimForm";

export const metadata = { title: "Claim this business", robots: { index: false, follow: false } };

export default async function ClaimPage({ params }) {
  const l = await publicListing((await params).slug);
  if (!l) notFound();
  const path = `/business/directory/listing/${l.slug}`;
  const here = `${path}/claim`;
  const session = await getFirebaseSession();
  const business = hasBusinessAccess(session);
  const claim = business ? await myClaim(session, l.slug) : null;
  const sms = smsTarget(l);

  let body;
  if (l.claimStatus === "CLAIMED") {
    body = claim?.status === "APPROVED"
      ? <Done />
      : <div className="alert alert-info"><Icon name="info" size={16} /><span>This listing has already been claimed. If you are the owner and didn&apos;t claim it, <Link href={`/contact?about=${encodeURIComponent(`Disputed claim: ${l.name} (${l.slug})`)}`}>tell us</Link>.</span></div>;
  } else if (!session) {
    body = (
      <div className="card stack-sm">
        <h2 style={{ margin: 0, fontSize: "1.15rem" }}>First, sign in to your business account</h2>
        <p className="small" style={{ margin: 0 }}>The listing is linked to your InnovaCare business workspace, where you edit your page, take bookings and see your stats. It&apos;s free to start.</p>
        <div className="row">
          <Link href={`/login?next=${encodeURIComponent(here)}`} className="btn btn-primary" id="claim-login"><Icon name="user" size={16} /> Sign in</Link>
          <Link href="/business/register" className="btn btn-ghost"><Icon name="store" size={16} /> Create a business account</Link>
        </div>
        <p className="hint" style={{ margin: 0 }}>After creating your account, come back to this page to finish the claim.</p>
      </div>
    );
  } else if (!business) {
    body = <div className="alert alert-info"><Icon name="info" size={16} /><span>You are signed in with a tax account. Claims need a business account: <Link href="/business/register">create one</Link> with another email, then come back here.</span></div>;
  } else if (claim?.status === "APPROVED") {
    body = <Done />;
  } else {
    body = <ClaimForm slug={l.slug} name={l.name} smsTo={sms?.masked || null} initial={claim ? { status: claim.status, method: claim.method, sentTo: claim.sentTo, decisionNote: claim.decisionNote, role: claim.role } : null} />;
  }

  return (
    <main className="section container dir-page" style={{ maxWidth: 760 }}>
      <Breadcrumbs items={[{ name: "Directory", href: "/business/directory" }, { name: l.name, href: path }, { name: "Claim", href: here }]} />
      <div className="stack">
        <div>
          <span className="kicker">Claim this business</span>
          <h1 style={{ margin: "6px 0 4px" }}>{l.name}</h1>
          <p className="muted" style={{ margin: 0 }}>{[l.address, cityLabel(l.city, l.state), l.phone].filter(Boolean).join(" · ")}</p>
        </div>
        {body}
        <p className="hint">Claiming is free. We never ask for payment details to verify a business. Only the owner or someone the owner authorized may claim a listing.</p>
      </div>
    </main>
  );
}

function Done() {
  return (
    <div className="card stack-sm">
      <span className="pill up" style={{ alignSelf: "flex-start" }}><Icon name="check" size={12} /> Verified: this listing is yours</span>
      <p className="small" style={{ margin: 0 }}>Next, check the details we bring over from the listing, add photos and services, and publish your page. It then replaces the listing in the directory.</p>
      <div className="row">
        <Link href="/portal/business/profile" className="btn btn-primary"><Icon name="megaphone" size={16} /> Set up my page</Link>
        <Link href="/portal/business/directory" className="btn btn-ghost"><Icon name="chart" size={16} /> Directory stats</Link>
      </div>
    </div>
  );
}