import { redirect } from "next/navigation";
import { getFirebaseSession, nativeApp } from "@/lib/auth";
import { safeNext } from "@/lib/idle";
import MobileAuth from "@/components/mobile/MobileAuth";

export const metadata = { title: "Sign in" };

// The app's own sign-in screen; returns to the /m screen that asked for it. The business
// app always shows the business version; the client app always the client one.
export default async function Page({ searchParams }) {
  const app = await nativeApp();
  const asked = safeNext((await searchParams)?.next);
  const fallback = app === "client" ? "/m/client" : "/m";
  const next = asked?.startsWith("/m") ? asked : fallback;
  if (await getFirebaseSession()) redirect(next);
  const business = app === "business" || (app !== "client" && next.startsWith("/m/business"));
  return <MobileAuth mode="login" next={next} business={business} />;
}
