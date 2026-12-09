import Link from "next/link";
import { money } from "@/lib/billing";
import Icon from "@/components/Icon";

const longDate = (iso) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");

// The plan at the top of the billing screens: name, status, price and the next date.
export default function PlanCard({ summary, href, children }) {
  const body = (
    <>
      <div className="m-card-row" style={{ alignItems: "center" }}>
        <span className={`m-pill ${summary.tone}`}><i />{summary.label}</span>
        {href && <Icon name="chevron" size={20} />}
      </div>
      <h3 style={{ marginTop: 10 }}>{summary.plan ? `InnovaBook ${summary.name}` : summary.name}</h3>
      {summary.cents > 0 && <p className="m-plan-price"><b>{money(summary.cents)}</b> / month</p>}
      {summary.date && <p>{summary.dateLabel} · {longDate(summary.date)}</p>}
      {children}
    </>
  );
  return href
    ? <Link href={href} className="m-card m-plan-card" style={{ display: "block", textDecoration: "none", color: "inherit" }}>{body}</Link>
    : <div className="m-card m-plan-card">{body}</div>;
}
