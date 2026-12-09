import Link from "next/link";
import Icon from "@/components/Icon";
import Concierge from "@/components/mobile/Concierge";
import { innovaiReady } from "@/lib/innovai";

export const metadata = { title: "Ask InnovAI" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }) {
  const q = String((await searchParams)?.q || "").slice(0, 300);
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/client"><Icon name="back" size={24} /> Ask InnovAI</Link></div>
      <p className="m-sub">Say what you want, when and where. InnovAI finds local businesses with open times.</p>
      {innovaiReady() ? <Concierge initial={q} /> : <div className="m-alert info">InnovAI is being switched on. Use search on Explore in the meantime.</div>}
    </main>
  );
}
