import { cache } from "react";
import { notFound } from "next/navigation";
import BookingFlow from "@/components/website/BookingFlow";
import BusinessFrame from "@/components/website/BusinessFrame";
import { publicServices, publicStaff, resolveBusinessWith } from "@/lib/business-booking";
import { matchServiceByName } from "@/lib/business-display";
import { publicWebsiteConfig } from "@/lib/website";
import { websiteView } from "@/lib/website-view";

// One read of the business per request, shared by the metadata and the page.
const load = cache((slug) => resolveBusinessWith(slug, async (profile) => {
  const [services, staff, config] = await Promise.all([publicServices(profile.businessId), publicStaff(profile.businessId), publicWebsiteConfig(profile.businessId)]);
  return { config, view: websiteView({ profile, services, staff }) };
}));

export async function generateMetadata({ params }) {
  const business = await load((await params).slug);
  if (!business) return { title: { absolute: "Business not found" }, robots: { index: false } };
  const { view } = business;
  const title = `Book with ${view.name}${view.place ? `, ${view.place}` : ""}`;
  const description = `Choose a service, pick a day and a time, and book online with ${view.name}${view.place ? ` in ${view.place}` : ""}.`;
  const url = `/business/${view.slug}/book`;
  const image = view.cover || view.logo;
  const images = image ? [{ url: image, alt: view.name }] : [];
  return {
    title: { absolute: title },
    description,
    applicationName: view.name,
    keywords: null,
    authors: null,
    creator: null,
    publisher: null,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: view.name, type: "website", images },
    twitter: { card: view.cover ? "summary_large_image" : "summary", title, description, images },
  };
}

export default async function BookBusinessPage({ params, searchParams }) {
  const business = await load((await params).slug);
  if (!business) notFound();
  const { config, view } = business;
  const query = (await searchParams) || {};
  // ?service=<id>, or ?style=<name> from the business's own website ("Book this style").
  const startService = view.services.some((s) => s.id === query.service) ? query.service : matchServiceByName(view.services, query.style) || "";

  return (
    <BusinessFrame view={view} config={config}>
      <main className="bw-wrap bw-bookpage">
        <h1>Book with {view.name}</h1>
        {view.bookable
          ? <BookingFlow view={view} startService={startService} />
          : <p>Online booking is not available right now.{view.phone && <> Please call <a href={view.phoneHref}>{view.phone}</a>.</>}</p>}
      </main>
    </BusinessFrame>
  );
}