import Link from "next/link";
import { redirect } from "next/navigation";
import Icon from "@/components/Icon";
import SignOut from "@/components/mobile/SignOut";
import { APP_SCHEMES } from "@/lib/app-mode";
import { appMode, getFirebaseSession, hasBusinessAccess } from "@/lib/auth";

export const metadata = { title: "Use the other app" };
export const dynamic = "force-dynamic";

// The two apps are separate: InnovaCare Business for owners, InnovaCare for clients. An
// account opened in the app that isn't its own lands here, with the way to the right app
// and a sign-out to use another account. Anyone already in the right place moves on.
export default async function Page() {
  const [s, app] = await Promise.all([getFirebaseSession(), appMode()]);
  const owner = s && hasBusinessAccess(s);
  if (app === "business") {
    if (!s) redirect("/m/login?next=/m/business/appointments");
    if (owner) redirect("/m/business/appointments");
    if (s.role === "PREPARER") redirect("/admin");
  } else if (!owner) {
    redirect("/m/client");
  }

  const toClient = app === "business";
  return (
    <main className="m-main m-auth">
      <div className="m-auth-mark"><Icon name={toClient ? "sparkle" : "store"} size={28} /></div>
      <h1>{toClient ? "This app is for business owners" : "Your business is in InnovaCare Business"}</h1>
      <p className="m-sub">
        {toClient
          ? <>You&apos;re signed in as <b>{s.email}</b>, a client account. To book local services and follow your tax return, use the <b>InnovaCare</b> app.</>
          : <>Appointments, clients, checkout and marketing for your business are in the <b>InnovaCare Business</b> app. Here you can still book and follow your own bookings.</>}
      </p>
      <a className="m-btn teal m-gap" href={`${APP_SCHEMES[toClient ? "client" : "business"]}://open`}>
        Open {toClient ? "InnovaCare" : "InnovaCare Business"}
      </a>
      {!toClient && <Link className="m-btn ghost m-gap" href="/m/client">Back to Explore</Link>}
      {toClient && (
        <>
          <p className="m-sub m-gap">Have a business account? Sign out, then sign in with it or create one.</p>
          <SignOut to="/m/login?next=/m/business/appointments" />
        </>
      )}
    </main>
  );
}
