"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";

// The bell at the top of the main screens: opens the notification center, with the
// number of unread notices. Refreshed when the screen changes or the app comes back.
export default function Bell({ app = "business" }) {
  const path = usePathname();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let live = true;
    const load = () => fetch(`/api/inbox?app=${app}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { unread: 0 }))
      .then((d) => live && setUnread(Number(d.unread) || 0))
      .catch(() => {});
    load();
    const onShow = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onShow);
    return () => { live = false; document.removeEventListener("visibilitychange", onShow); };
  }, [app, path]);
  return (
    <Link href={`/m/${app}/notifications`} className="m-icon-btn m-bell" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} prefetch={false}>
      <Icon name="bell" size={22} />
      {unread > 0 && <span className="m-badge">{unread > 99 ? "99+" : unread}</span>}
    </Link>
  );
}
