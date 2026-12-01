// Search and AI-assistant facts for the tax practice. One source for the /tax page
// metadata, its structured data (LocalBusiness + FAQ), /llms.txt and the site keywords.
//
// Phone and email shown on the page come from the CMS site settings. The street address
// and hours are kept here in a clean, structured form because search engines need
// separate fields; update them here if the office moves or the hours change.

export const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";
export const abs = (path) => new URL(path, SITE).toString();

export const TAX_BUSINESS = {
  name: "InnovaCare Tax Services",
  shortName: "InnovaCare Tax",
  path: "/tax",
  telephone: "+1-478-442-9926",
  email: "contact@innovacarereview.com",
  address: { streetAddress: "211 Rusty Plow Lane", addressLocality: "Perry", addressRegion: "GA", postalCode: "31069", addressCountry: "US" },
  hoursText: "Monday to Saturday, 9 AM to 5 PM",
  openingHours: { days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "09:00", closes: "17:00" },
  // Perry is in Houston County, Middle Georgia. Returns are also prepared online.
  areaServed: ["Perry, GA", "Warner Robins, GA", "Centerville, GA", "Byron, GA", "Fort Valley, GA", "Kathleen, GA", "Macon, GA", "Houston County, GA", "Peach County, GA", "Georgia"],
  prices: [
    { name: "Essential tax return", price: 149, description: "Simple W-2 return: federal and one state return, standard deduction, Child Tax Credit and EITC, secure portal and e-file." },
    { name: "Plus tax return", price: 249, description: "Families and side income: itemized deductions, 1099 and gig income, education and childcare credits, dedicated preparer." },
  ],
};

// Kept under ~60 characters so Google shows it whole.
export const TAX_TITLE = "Tax Preparation in Perry, GA | InnovaCare Tax";
export const TAX_DESCRIPTION =
  "Tax preparation in Perry, Georgia and online: individual and family returns, self-employed and 1099 taxes, small business returns, IRS notices and amended returns. Federal and Georgia e-file, secure portal, returns from $149.";

export const TAX_KEYWORDS = [
  "tax preparation Perry GA", "tax preparer near me", "tax services Perry Georgia", "tax preparation Warner Robins",
  "tax preparer Macon GA", "Houston County tax preparation", "income tax return", "federal and Georgia tax return",
  "e-file tax return", "self-employed taxes", "1099 tax preparation", "gig worker taxes", "small business tax preparation",
  "Schedule C", "IRS notice help", "amended tax return", "prior year tax return", "Child Tax Credit", "EITC",
  "tax refund estimator", "online tax preparation", "ITIN tax return",
];

// Shown on the /tax page and repeated in its FAQ structured data: both must stay identical.
export const TAX_FAQ = [
  { q: "Where do you prepare tax returns?", a: "At our office at 211 Rusty Plow Lane in Perry, Georgia, for clients across Middle Georgia (Warner Robins, Centerville, Byron, Fort Valley and Macon), and online through our secure client portal." },
  { q: "How much does tax preparation cost?", a: "A simple W-2 return (Essential) starts at $149 and includes a federal and one state return. Families and returns with side or 1099 income (Plus) start at $249. Self-employed, rental and business returns are quoted after a short consultation. You pay when your return is ready to file." },
  { q: "Do you file federal and Georgia state returns electronically?", a: "Yes. We prepare and e-file federal returns and Georgia state returns. You review and sign your return before it is filed." },
  { q: "Can you help self-employed and gig workers?", a: "Yes. We handle 1099-NEC and 1099-K income from rideshare, delivery, freelance and side businesses, Schedule C with mileage and home-office deductions, self-employment tax and quarterly estimated payments." },
  { q: "I received a letter from the IRS. Can you help?", a: "Yes. Bring the notice in or upload it to your portal. We explain what it means, help you respond, and prepare an amended return for a prior year if something was missed." },
  { q: "What documents should I bring?", a: "Photo ID, Social Security cards or ITIN letters, W-2s and 1099s, 1098 mortgage interest and property tax, 1098-T and 1098-E, childcare provider details, health insurance forms (1095-A), last year's return and IRS letters, and bank details for direct deposit. Self-employed clients also bring income totals, expenses and mileage." },
  { q: "Can I do everything online?", a: "Yes. Create an account, answer a short questionnaire, upload photos or PDFs of your documents from your phone, then review and sign your return online. You can also book an in-person appointment." },
  { q: "What are your hours?", a: "Monday to Saturday, 9 AM to 5 PM. Call 478-442-9926 or book an appointment online." },
];

export function taxJsonLd() {
  const b = TAX_BUSINESS;
  const id = abs(`${b.path}#business`);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AccountingService",
        "@id": id,
        name: b.name,
        alternateName: b.shortName,
        url: abs(b.path),
        description: TAX_DESCRIPTION,
        image: abs("/photos/consult.jpg"),
        logo: abs("/brand/innovacare-software-logo-512.png"),
        telephone: b.telephone,
        email: b.email,
        priceRange: "$149+",
        address: { "@type": "PostalAddress", ...b.address },
        openingHoursSpecification: [{ "@type": "OpeningHoursSpecification", dayOfWeek: b.openingHours.days, opens: b.openingHours.opens, closes: b.openingHours.closes }],
        areaServed: b.areaServed.map((name) => ({ "@type": name === "Georgia" ? "State" : name.includes("County") ? "AdministrativeArea" : "City", name })),
        knowsAbout: ["Individual income tax returns", "Self-employment tax", "Small business taxes", "IRS notices", "Amended returns", "Georgia state income tax"],
        parentOrganization: { "@id": abs("/#organization") },
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Tax preparation services",
          itemListElement: [
            ...b.prices.map((p) => ({
              "@type": "Offer", price: String(p.price), priceCurrency: "USD",
              itemOffered: { "@type": "Service", name: p.name, description: p.description, serviceType: "Tax preparation" },
            })),
            ...["Self-employed and 1099 tax preparation", "Small business tax returns", "IRS notice review and response", "Amended and prior-year returns", "Tax planning"].map((name) => ({
              "@type": "Offer", itemOffered: { "@type": "Service", name, serviceType: "Tax preparation" },
            })),
          ],
        },
      },
      {
        "@type": "WebPage",
        "@id": abs(`${b.path}#webpage`),
        url: abs(b.path),
        name: TAX_TITLE,
        description: TAX_DESCRIPTION,
        about: { "@id": id },
        isPartOf: { "@id": abs("/#website") },
      },
      {
        "@type": "FAQPage",
        "@id": abs(`${b.path}#faq`),
        mainEntity: TAX_FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
}

export const jsonLdScript = (data) => JSON.stringify(data).replace(/</g, "\\u003c");
