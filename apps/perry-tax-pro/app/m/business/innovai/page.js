import Link from "next/link";
import { getFirebaseSession } from "@/lib/auth";
import { coachOverview } from "@/lib/innovai";
import Icon from "@/components/Icon";
import InnovAIChat from "@/components/mobile/InnovAIChat";

export const metadata = { title: "InnovAI coach" };
export const dynamic = "force-dynamic";

const PARTS = [["reviews", "Reviews", 40], ["bookings", "Bookings (90 days)", 25], ["online", "Online booking", 15], ["profile", "Profile", 10], ["fresh", "New business boost", 10]];
const STARTERS = ["How do I raise my score?", "Write 3 short taglines for my business.", "Write a text to bring back clients I haven't seen in a while.", "Which service should I promote this month?"];

// The owner's coach: the directory score explained, what to do next, and a chat.
export default async function Page({ searchParams }) {
  const o = await coachOverview(await getFirebaseSession());
  const asked = String((await searchParams)?.ask || "").slice(0, 300);
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/marketing"><Icon name="back" size={24} /> InnovAI</Link></div>
      {!o.profile ? (
        <div className="m-empty"><Icon name="sparkle" size={40} /><b>Set up your business first</b>Once your profile is in, InnovAI can coach you.<Link className="m-btn m-gap" href="/portal/business/profile">Set up my profile</Link></div>
      ) : (
        <>
          <div className="m-card m-ai-score">
            <div className="m-ai-ring" style={{ "--p": o.score }}><b>{Math.round(o.score)}</b><span>/100</span></div>
            <div style={{ minWidth: 0 }}>
              <h3>Your directory score</h3>
              <p>It sets where {o.profile.name} shows in the InnovaBook directory. It comes from your reviews, bookings and page, never from paying.</p>
            </div>
          </div>
          <div className="m-card">
            {PARTS.map(([k, label, max]) => (
              <div key={k} className="m-ai-bar"><span>{label}</span><div><i style={{ width: `${Math.min(100, (o.parts[k] / max) * 100)}%` }} /></div><b>{Math.round(o.parts[k])}/{max}</b></div>
            ))}
          </div>

          {o.tips.length > 0 && (
            <>
              <div className="m-section"><h2>Your next steps</h2></div>
              <div className="m-list">
                {o.tips.map((t) => (
                  <div key={t.id} className="m-row" style={{ alignItems: "flex-start" }}>
                    <div className="m-row-icon"><span className="m-pill ok">+{Math.round(t.points)}</span></div>
                    <div className="m-row-text"><b>{t.title}</b><span>{t.why}</span>
                      <span style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                        <Link className="m-btn small ghost" href={t.href}>Do it</Link>
                        {t.ask && <Link className="m-btn small ghost" href={`/m/business/innovai?ask=${encodeURIComponent(t.ask)}#chat`}><Icon name="sparkle" size={14} /> Write it with InnovAI</Link>}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="m-section" id="chat"><h2>Ask InnovAI</h2></div>
          {o.ready ? <InnovAIChat key={asked} starters={STARTERS} ask={asked} /> : <div className="m-alert info">InnovAI chat is being switched on. Your score and next steps above are up to date.</div>}
        </>
      )}
    </main>
  );
}
