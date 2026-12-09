import Link from "next/link";
import { redirect } from "next/navigation";
import { getFirebaseSession } from "@/lib/auth";
import { listNotices } from "@/lib/inbox";
import Icon from "@/components/Icon";
import NoticeCenter from "@/components/mobile/NoticeCenter";

export const metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await getFirebaseSession();
  if (!session) redirect("/m/login?next=/m/client/notifications");
  const notices = await listNotices(session.uid, "client");
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/client"><Icon name="back" size={24} /> Notifications</Link></div>
      <NoticeCenter app="client" notices={notices} nowMs={Date.now()} timeZone="America/New_York"
        empty="Booking confirmations, changes and reminders will appear here." />
      <Link className="m-btn ghost m-gap" href="/m/client/bookings"><Icon name="calendar" size={20} /> My bookings</Link>
    </main>
  );
}
