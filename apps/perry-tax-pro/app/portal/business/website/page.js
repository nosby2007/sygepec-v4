import Link from "next/link";
import { Empty, PageHead } from "@/components/ui";
import { websiteFonts } from "@/components/website/fonts";
import { getFirebaseSession, requireBusinessClient } from "@/lib/auth";
import { getOwnProfile } from "@/lib/business-booking";
import { SITE_URL } from "@/lib/business-display";
import { getWebsite } from "@/lib/website";
import { loadWebsiteView } from "@/lib/website-data";
import WebsiteStudio from "./WebsiteStudio";

export const metadata = { title: "Website Studio" };

export default async function Page() {
  await requireBusinessClient();
  const session = await getFirebaseSession();
  const profile = await getOwnProfile(session);
  const head = <PageHead kicker="Business" icon="sparkle" title="Website Studio" desc="Choose how your website looks. Visitors see a change only after you publish it." />;
  if (!profile) {
    return (
      <>
        {head}
        <div className="card">
          <Empty icon="store" title="Start with your business details">Your website is built from your name, services, photos and hours.</Empty>
          <p style={{ textAlign: "center" }}><Link className="btn btn-primary" href="/portal/business/profile">Add my business details</Link></p>
        </div>
      </>
    );
  }
  const [website, view] = await Promise.all([getWebsite(session), loadWebsiteView(profile)]);
  return (
    <div className={websiteFonts}>
      {head}
      <WebsiteStudio initial={website} view={view} isPublic={profile.status === "PUBLISHED"} url={`${SITE_URL}/business/${profile.slug}`} path={`/business/${profile.slug}`} />
    </div>
  );
}
