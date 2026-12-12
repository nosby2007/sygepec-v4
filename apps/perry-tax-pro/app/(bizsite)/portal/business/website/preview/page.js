import Link from "next/link";
import { redirect } from "next/navigation";
import BusinessWebsite from "@/components/website/BusinessWebsite";
import Icon from "@/components/Icon";
import { getFirebaseSession, requireBusinessClient } from "@/lib/auth";
import { getOwnProfile } from "@/lib/business-booking";
import { getWebsite } from "@/lib/website";
import { loadWebsiteView } from "@/lib/website-data";
import "./preview.css";

export const metadata = { title: { absolute: "Draft preview" }, robots: { index: false, follow: false } };

// The owner's saved draft on the whole screen. It is here, outside the portal's menus, so it
// looks like the real page; the sign-in check is the same as in the portal.
export default async function Page() {
  await requireBusinessClient();
  const session = await getFirebaseSession();
  const profile = await getOwnProfile(session);
  if (!profile) redirect("/portal/business/website");
  const [{ draft }, view] = await Promise.all([getWebsite(session), loadWebsiteView(profile)]);
  return (
    <>
      <div className="ws-preview-bar">
        <span>Draft preview. Only you can see this page.</span>
        <Link href="/portal/business/website"><Icon name="back" size={16} /> Back to the Studio</Link>
      </div>
      <BusinessWebsite view={view} config={draft} preview />
    </>
  );
}
