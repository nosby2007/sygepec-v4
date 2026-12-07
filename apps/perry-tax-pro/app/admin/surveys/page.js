import { redirect } from "next/navigation";
import { Empty, Kpi, PageHead } from "@/components/ui";
import { when } from "@/components/support/ui";
import { getFirebaseSession, requireRole } from "@/lib/auth";
import { isGeneralAdmin } from "@/lib/staff";
import { storeReviewOn, surveyResults } from "@/lib/surveys";

export const metadata = { title: "App surveys" };
export const dynamic = "force-dynamic";

const APP_LABEL = { client: "InnovaBook (clients)", business: "InnovaBook Business" };
const nps = (v) => (v === null ? "—" : v > 0 ? `+${v}` : String(v));
const tone = (v) => (v === null ? undefined : v >= 30 ? "green" : v >= 0 ? "gold" : "rose");

export default async function Page({ searchParams }) {
  await requireRole("PREPARER");
  if (!await isGeneralAdmin(await getFirebaseSession())) redirect("/admin/my-work");
  const params = await searchParams;
  const filter = ["client", "business"].includes(params?.app) ? params.app : null;
  const { rows, byApp } = await surveyResults();
  const shown = (filter ? rows.filter((r) => r.app === filter) : rows).slice(0, 300);
  return (
    <>
      <PageHead kicker="General admin" icon="star" title="App surveys"
        desc="What clients and businesses think of the apps (last 12 months). NPS = % who answer 9–10 minus % who answer 0–6." />
      <div className="grid-3">
        {["client", "business"].map((a) => (
          <Kpi key={a} label={APP_LABEL[a]} icon="star" tone={tone(byApp[a].nps)} value={`NPS ${nps(byApp[a].nps)}`}
            foot={`${byApp[a].count} answer(s) · ease ${byApp[a].ease ?? "—"}/5 · ${byApp[a].promoters} fans, ${byApp[a].detractors} unhappy`} />
        ))}
        <Kpi label="Store ratings" icon="shield" tone={storeReviewOn() ? "green" : "gold"} value={storeReviewOn() ? "On" : "Off"}
          foot={storeReviewOn() ? "The apps ask for a store rating" : "Turn on after the apps are published (STORE_REVIEW=on)"} />
      </div>

      <div className="grid-2 mt">
        {["client", "business"].map((a) => (
          <div key={a} className="card">
            <h3>Most used: {APP_LABEL[a]}</h3>
            {byApp[a].uses.length === 0 ? <p className="small muted">No answers yet.</p> : (
              <ul className="timeline-list">{byApp[a].uses.map(([u, n]) => <li key={u}><b>{u}</b><span className="hint">{n} of {byApp[a].count}</span></li>)}</ul>
            )}
          </div>
        ))}
      </div>

      <div className="card mt table-wrap">
        <div className="row between">
          <h3 style={{ margin: 0 }}>Answers</h3>
          <div className="seg">
            {[[null, "All"], ["client", "Clients"], ["business", "Businesses"]].map(([k, l]) => (
              <a key={l} className={filter === k ? "on" : ""} style={{ padding: "7px 13px", borderRadius: 10 }} href={k ? `/admin/surveys?app=${k}` : "/admin/surveys"}>{l}</a>
            ))}
          </div>
        </div>
        {shown.length === 0 ? <Empty icon="star" title="No answers yet">Answers appear here once people take the survey in the apps or on the website.</Empty> : (
          <table>
            <thead><tr><th>When (ET)</th><th>App</th><th className="num">Score</th><th className="num">Ease</th><th>Comment</th><th>Uses</th><th>Who</th></tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={r.id}>
                <td className="small">{when(r.createdAt)}</td>
                <td className="small">{r.app === "business" ? "Business" : "Client"} · {r.platform}{r.appVersion ? ` ${r.appVersion}` : ""}</td>
                <td className="num"><b style={{ color: r.score >= 9 ? "var(--green, #0d6b44)" : r.score <= 6 ? "var(--red, #8f1d1d)" : undefined }}>{r.score}</b></td>
                <td className="num">{r.ease ?? "—"}</td>
                <td className="small" style={{ maxWidth: 380 }}>{r.comment || "—"}</td>
                <td className="small">{(r.uses || []).join(", ") || "—"}</td>
                <td className="small">{r.name}{r.trigger === "settings" ? " (from settings)" : ""}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
