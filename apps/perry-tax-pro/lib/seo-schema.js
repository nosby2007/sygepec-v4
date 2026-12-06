// Shared search and link-preview helpers for the public pages.
//
// pageMeta() gives an indexable page its full metadata: title, description, canonical, and
// the same title, text and picture for link previews (Facebook, WhatsApp, LinkedIn, X,
// iMessage). Without it a page inherited the home page's preview, so every shared link
// looked the same.
//
// The structured-data nodes describe what is really on each page (schema.org), linked by
// @id to the organization and the tax practice declared once in app/layout.js and /tax.
import { abs, jsonLdScript } from "@/lib/tax-seo";

export const ORG_ID = abs("/#organization");
export const WEBSITE_ID = abs("/#website");
export const TAX_ID = abs("/tax#business");
export const SITE_NAME = "InnovaCare Software";

export function pageMeta({ title, absolute = false, description, path, image = "/photos/consult.jpg", imageAlt, type = "website", keywords, openGraph = {}, ...rest }) {
  const images = [{ url: image, alt: imageAlt || title }];
  return {
    title: absolute ? { absolute: title } : title,
    description,
    ...(keywords ? { keywords } : {}),
    alternates: { canonical: path },
    openGraph: { type, url: path, title, description, siteName: SITE_NAME, locale: "en_US", images, ...openGraph },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    ...rest,
  };
}

// items: [name, path] pairs from the home page down to this page.
export const breadcrumb = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(path) })),
});

export const webPage = (type, { path, name, description, about, extra = {} }) => ({
  "@type": type,
  "@id": abs(`${path}#webpage`),
  url: abs(path),
  name,
  description,
  isPartOf: { "@id": WEBSITE_ID },
  inLanguage: "en-US",
  ...(about ? { about: { "@id": about } } : {}),
  ...extra,
});

export const ldGraph = (...nodes) => jsonLdScript({ "@context": "https://schema.org", "@graph": nodes.flat().filter(Boolean) });
