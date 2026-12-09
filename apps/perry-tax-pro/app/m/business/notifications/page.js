import Link from "next/link";
import { getFirebaseSession } from "@/lib/auth";
import { bookingSettingsOf, getOwnProfile, listOwnerBookings } from "@/lib/business-booking";
import { listNotices } from "@/lib/inbox";
import Icon from "@/components/Icon";
import NoticeCenter from "@/components/mobile/NoticeCenter";

export const metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await getFirebaseSession();
  const [notices, profile, bookings] = await Promise.all([
    listNotices(session.uid, "business"),
    getOwnProfile(session).catch(() => null),
    listOwnerBookings(session).catch(() => []),
  ]);
  const nowMs = Date.now();
  const toConfirm = bookings.filter((b) => b.status === "REQUESTED" && b.start_ms > nowMs).length;
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/appointments"><Icon name="back" size={24} /> Notifications</Link></div>
      {toConfirm > 0 && (
        <Link className="m-card m-card-row" href="/m/business/appointments?requests=1" style={{ textDecoration: "none", color: "inherit", alignItems: "center" }}>
          <span className="m-notice-icon k-appointment"><Icon name="clipboard" size={20} /></span>
          <div style={{ flex: 1 }}><h3 style={{ fontSize: 17 }}>{toConfirm} booking request{toConfirm === 1 ? "" : "s"} to confirm</h3><p>Clients are waiting for your answer.</p></div>
          <Icon name="chevron" size={20} />
        </Link>
      )}
      <NoticeCenter app="business" notices={notices} nowMs={nowMs} timeZone={bookingSettingsOf(profile).timeZone}
        empty="New bookings, cancellations, reviews and billing updates will appear here." />
      <p className="m-sub" style={{ marginTop: 18, textAlign: "center" }}>Turn on notifications for InnovaBook Business in your phone settings to get them right away.</p>
    </main>
  );
}
