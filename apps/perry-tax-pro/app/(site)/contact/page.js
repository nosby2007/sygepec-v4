import { pageMeta, breadcrumb, webPage, TAX_ID } from "@/lib/seo-schema";
import SchemaGraph from "@/components/SchemaGraph";
import Icon from "@/components/Icon";
import Markdown from "@/components/Markdown";
import { PageHero } from "@/components/CmsViews";
import { CONTACT_TOPICS, getSiteSettings, publicEntry } from "@/lib/cms";
import ContactForm from "./ContactForm";
import { contactTopicFor } from "@/lib/platform";

const TITLE = "Contact Us in Perry, GA";
const DESCRIPTION = "Call 478-442-9926, email us or visit 211 Rusty Plow Lane, Perry, GA. Open Monday to Saturday, 9 AM to 5 PM. Book a tax appointment or ask about software.";
export const metadata = pageMeta({ title: TITLE, description: DESCRIPTION, path: "/contact", imageAlt: "A tax preparer meeting a client" });
const SCHEMA = [webPage("ContactPage", { path: "/contact", name: TITLE, description: DESCRIPTION, about: TAX_ID }), breadcrumb([["Home", "/"], ["Contact", "/contact"]])];

export default async function ContactPage({ searchParams }) {
  // Links from the InnovaCare Software pages say what the visitor is interested in.
  const about = String((await searchParams)?.about || "").trim().slice(0, 80);
  const topic = contactTopicFor(about);
  const [page, site] = await Promise.all([publicEntry("PAGE", "contact"), getSiteSettings()]);
  return (
    <main className="section container" style={{ paddingTop: 48 }}>
      <SchemaGraph nodes={SCHEMA} />
      <PageHero eyebrow="Contact" title={page?.title || "Get in touch"} summary={page?.summary || "Send us a message and we'll get back to you."} />
      <div className="grid-main" style={{ alignItems: "start" }}>
        <ContactForm topics={CONTACT_TOPICS} initialTopic={topic} initialMessage={about ? `About: ${about}\n\n` : ""} />
        <aside className="stack">
          {(site.phone || site.email || site.address || site.hours) && (
            <div className="card stack-sm">
              <h3>Reach us</h3>
              {site.phone && <a href={`tel:${site.phone.replace(/[^\d+]/g, "")}`} className="row nowrap small"><Icon name="phone" size={15} />{site.phone}</a>}
              {site.email && <a href={`mailto:${site.email}`} className="row nowrap small"><Icon name="mail" size={15} />{site.email}</a>}
              {site.address && <span className="row nowrap small"><Icon name="building" size={15} />{site.address}</span>}
              {site.hours && <span className="row nowrap small"><Icon name="clock" size={15} />{site.hours}</span>}
            </div>
          )}
          {page?.body && <div className="card"><Markdown text={page.body} /></div>}
        </aside>
      </div>
    </main>
  );
}
