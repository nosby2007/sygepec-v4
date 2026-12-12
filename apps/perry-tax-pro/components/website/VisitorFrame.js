import Link from "next/link";
import { publicWebsiteConfig } from "@/lib/website";
import { websiteView } from "@/lib/website-view";
import BusinessFrame from "./BusinessFrame";
import "@/app/(site)/site.css";

// Pages a business's client opens outside its website: their booking, the end of a payment.
// profile: the business (resolveBusiness), or null when it is unknown or not online; the
// page then carries the InnovaBook name alone.
export default async function VisitorFrame({ profile, children }) {
  if (profile) {
    const config = await publicWebsiteConfig(profile.businessId);
    return <BusinessFrame plain view={websiteView({ profile })} config={config}>{children}</BusinessFrame>;
  }
  return (
    <div className="pub">
      <header className="site-header"><div className="container"><Link href="/find" className="logo"><span className="logo-mark">IB</span><span>InnovaBook<small>Book local services</small></span></Link></div></header>
      {children}
    </div>
  );
}