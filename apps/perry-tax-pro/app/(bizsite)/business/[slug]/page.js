import { cache } from "react";
import { notFound } from "next/navigation";
import QrWelcome from "@/components/QrWelcome";
import BusinessWebsite from "@/components/website/BusinessWebsite";
import { resolveBusiness } from "@/lib/business-booking";
import { promoKey } from "@/lib/directory-shared";
import { countView } from "@/lib/directory-views";
import { publicWebsiteConfig } from "@/lib/website";
import { loadWebsiteView } from "@/lib/website-data";
import { localBusinessLd } from "@/lib/website-view";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";

// One read of the business per request, shared by the metadata and the page.
// resolveBusiness answers only for published businesses with an active plan.
const load = cache(async (slug) => {
  const profile = await resolveBusiness(slug);
  return profile ? { profile, view: await loadWebsiteView(profile) } : null;
});

export async function generateMetadata({ params }) {
  const business = await load((await params).slug);
  if (!business) return { title: "Business not found", robots: { index: false } };
  const { profile, view } = business;
  const title = view.place ? `${profile.name}, ${view.place}` : profile.name;
  const description = profile.tagline || view.description.slice(0, 155) || `Book with ${profile.name} online.`;
  // The cover, or else the newest photo of their work, for link previews. An empty list keeps
  // the tax office's own photo (app/layout.js) off a business's link preview.
  const image = view.cover || view.photos[0]?.url || view.logo;
  const images = image ? [{ url: image, alt: profile.name }] : [];
  return {
    title: { absolute: title },
    description,
    applicationName: profile.name,
    keywords: null,
    authors: null,
    creator: null,
    publisher: null,
    alternates: { canonical: `/business/${profile.slug}` },
    openGraph: { title, description, url: `/business/${profile.slug}`, siteName: profile.name, type: "website", images },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images },
  };
}

export default async function BusinessWebsitePage({ params, searchParams }) {
  const business = await load((await params).slug);
  if (!business) notFound();
  const { profile, view } = business;
  const entryKey = promoKey("business", profile.businessId);
  const [config] = await Promise.all([publicWebsiteConfig(profile.businessId), countView(entryKey)]);
  // Arrived by scanning the business's QR code: the InnovaBook welcome comes first.
  const fromQr = (await searchParams)?.src === "qr";
  return (
    <>
      {fromQr && <QrWelcome name={profile.name} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessLd(profile, view, SITE)).replace(/</g, "\\u003c") }} />
      <BusinessWebsite view={view} config={config} entryKey={entryKey} />
    </>
  );
}
