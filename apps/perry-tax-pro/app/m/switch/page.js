import Link from "next/link";
import { redirect } from "next/navigation";
import Icon from "@/components/Icon";
import SignOut from "@/components/mobile/SignOut";
import { APP_SCHEMES, WRONG_APP, appAccountMismatch, appHome } from "@/lib/app-mode";
import { appMode, getFirebaseSession } from "@/lib/auth";

export const metadata = { title: "Use the other app" };
export const dynamic = "force-dynamic";

const COPY = {
  client: { icon: "sparkle", title: "Use the InnovaBook app", open: "InnovaBook", scheme: APP_SCHEMES.client },
  business: { icon: "store", title: "Use the InnovaBook Business app", open: "InnovaBook Business", scheme: APP_SCHEMES.business },
  staff: { icon: "lock", title: "Sign in on the website", open: null, scheme: null },
};

// The two apps are separate: InnovaBook Business for owners, InnovaBook for clients, so
// business and personal data never mix in one app. An account opened in the other app
// lands here: proxy.js has already ended its session (?for= names the right app). Older
// installs, recognised by the session marker only, still carry the session and get a
// sign-out button.
export default async function Page({ searchParams }) {
  const [s, app, params] = await Promise.all([getFirebaseSession(), appMode(), searchParams]);
  const wrong = s ? appAccountMismatch(app, s) : COPY[params?.for] ? params.for : null;
  if (!wrong) redirect(s || !app ? appHome(app) : `/m/login?next=${encodeURIComponent(appHome(app))}`);
  const c = COPY[wrong];
  const signIn = `/m/login?next=${encodeURIComponent(appHome(app))}`;

  return (
    <main className="m-main m-auth">
      <div className="m-auth-mark"><Icon name={c.icon} size={28} /></div>
      <h1>{c.title}</h1>
      <p className="m-sub">{WRONG_APP[wrong]}</p>
      {c.scheme && (
        <>
          <a className="m-btn teal m-gap" href={`${c.scheme}://open`}>Open {c.open}</a>
          <p className="m-sub m-gap">Don&apos;t have it yet? Download <b>{c.open}</b> from Google Play or the App Store.</p>
        </>
      )}
      {s
        ? <SignOut to={signIn} />
        : <Link className="m-btn ghost m-gap" href={signIn}>Sign in with another account</Link>}
    </main>
  );
}
