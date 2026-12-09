import Link from "next/link";
import { getFirebaseSession } from "@/lib/auth";
import { loadBusinessHome } from "@/lib/mobile-business";
import Icon from "@/components/Icon";
import ShareProfile from "@/components/mobile/ShareProfile";

export const metadata = { title: "Share profile" };

export default async function Page() {
  const h = await loadBusinessHome(await getFirebaseSession());
  const name = h.profile?.name || "Your business";
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/profile"><Icon name="back" size={24} /> Share profile</Link></div>
      {h.published && h.publicUrl ? (
        <ShareProfile url={h.publicUrl} name={name} />
      ) : (
        <div className="m-empty">
          <Icon name="qr" size={40} />
          <b>Publish your page first</b>
          Your link and QR code are ready as soon as your booking page is published.
          <Link className="m-btn m-gap" href="/portal/business/profile">Publish my page</Link>
        </div>
      )}
    </main>
  );
}
