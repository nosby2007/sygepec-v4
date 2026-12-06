import { redirect } from "next/navigation";
import { getFirebaseSession, nativeApp, hasBusinessAccess } from "@/lib/auth";

// The apps' front door. The client app always opens Explore. The business app (and a
// phone browser) needs a business account: business owners get their tabs, a client
// account signed in to the business app is told to use the client app (/m/switch).
export default async function Page() {
  const [s, app] = await Promise.all([getFirebaseSession(), nativeApp()]);
  if (app === "client") redirect("/m/client");
  if (!s) redirect("/m/login?next=/m/business/appointments");
  if (s.role === "PREPARER") redirect("/admin");
  if (hasBusinessAccess(s)) redirect("/m/business/appointments");
  redirect(app === "business" ? "/m/switch" : "/m/client");
}
