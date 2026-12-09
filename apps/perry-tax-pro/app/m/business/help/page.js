import Link from "next/link";
import Icon from "@/components/Icon";
import { getSiteSettings } from "@/lib/cms";
import { HELP_TOPICS as TOPICS } from "@/lib/help-topics";

export const metadata = { title: "Help center" };


export default async function Page() {
  const site = await getSiteSettings().catch(() => null);
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/profile"><Icon name="back" size={24} /> Help center</Link></div>
      {TOPICS.map((t) => (
        <section key={t.title}>
          <div className="m-section"><h2>{t.title}</h2></div>
          <div className="m-list">
            {t.items.map(([q, a]) => (
              <details key={q} className="m-row" style={{ display: "block" }}>
                <summary style={{ fontSize: 17, fontWeight: 600, cursor: "pointer" }}>{q}</summary>
                <p className="m-sub" style={{ margin: "10px 0 0" }}>{a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
      <div className="m-section"><h2>Still need help?</h2></div>
      <div className="m-btns">
        {site?.phone && <a className="m-btn ghost" href={`tel:${site.phone.replace(/[^\d+]/g, "")}`}><Icon name="phone" size={18} /> Call {site.phone}</a>}
        {site?.email && <a className="m-btn ghost" href={`mailto:${site.email}?subject=${encodeURIComponent("Help with the InnovaBook app")}`}><Icon name="mail" size={18} /> Email us</a>}
        <Link className="m-btn" href="/contact"><Icon name="chat" size={18} /> Send a message</Link>
      </div>
    </main>
  );
}
