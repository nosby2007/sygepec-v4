import { pageMeta, breadcrumb, TAX_ID } from "@/lib/seo-schema";
import SchemaGraph from "@/components/SchemaGraph";

const TITLE = "Free 2026 Federal Tax Refund Estimator";
const DESCRIPTION = "Estimate your 2026 federal tax refund or balance due in about a minute with this free calculator from the InnovaCare Tax preparers in Perry, GA.";
export const metadata = pageMeta({ title: TITLE, description: DESCRIPTION, path: "/estimator", image: "/photos/paperwork.jpg", imageAlt: "Tax forms and calculator", keywords: ["tax refund estimator", "tax refund calculator 2026", "federal tax calculator", "how much will my refund be"] });
const SCHEMA = [
  { "@type": "WebApplication", "@id": "https://innovacaresoftware.com/estimator#app", name: "2026 Federal Tax Refund Estimator", applicationCategory: "FinanceApplication", operatingSystem: "Web", url: "https://innovacaresoftware.com/estimator", description: DESCRIPTION, isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, provider: { "@id": TAX_ID } },
  breadcrumb([["Home", "/"], ["Tax services", "/tax"], ["Refund estimator", "/estimator"]]),
];
import Estimator from "./Estimator";

export default function Page() {
  return (
    <main className="section" style={{ paddingTop: 60 }}>
      <SchemaGraph nodes={SCHEMA} />
      <div className="container">
        <div className="section-head">
          <span className="eyebrow"><span className="dot" /> Free Tool · Live results</span>
          <h1 style={{ fontSize: "clamp(2rem,4vw,3rem)", margin: "16px 0 12px" }}>
            2026 <span className="grad-text">Refund Estimator</span>
          </h1>
          <p>See where you stand in seconds. Results update as you type.</p>
        </div>
        <Estimator />
      </div>
    </main>
  );
}
