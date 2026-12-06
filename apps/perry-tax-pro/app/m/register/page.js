import { redirect } from "next/navigation";
import { getFirebaseSession, nativeApp } from "@/lib/auth";
import { safeNext } from "@/lib/idle";
import MobileAuth from "@/components/mobile/MobileAuth";

export const metadata = { title: "Create account" };

// Sign-up inside the app: a business account in the business app, a client account in
// the client app (in a phone browser, from ?type=business or the screen asked for).
export default async function Page({ searchParams }) {
  const params = await searchParams;
  const app = await nativeApp();
  const asked = safeNext(params?.next);
  const fallback = app === "client" ? "/m/client" : "/m";
  const next = asked?.startsWith("/m") ? asked : fallback;
  if (await getFirebaseSession()) redirect(next);
  const business = app === "business" || (app !== "client" && (params?.type === "business" || next.startsWith("/m/business")));
  return <MobileAuth mode="register" next={next} business={business} />;
}
