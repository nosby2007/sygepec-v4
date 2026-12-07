import { redirect } from "next/navigation";
import { appMode, getFirebaseSession, hasBusinessAccess, nativeApp } from "@/lib/auth";
import TabBar from "@/components/mobile/TabBar";
import SurveyPrompt from "@/components/survey/SurveyPrompt";

export default async function BusinessAppLayout({ children }) {
  // Sign-in stays inside the app; other accounts go to their own screens.
  const [s, native] = await Promise.all([getFirebaseSession(), nativeApp()]);
  // The client app never shows the business tabs: owners open the business app for those.
  if (native === "client") redirect("/m/switch");
  if (!s) redirect("/m/login?next=/m/business/appointments");
  if (!hasBusinessAccess(s)) redirect(s.role === "PREPARER" ? "/admin" : (await appMode()) === "business" ? "/m/switch" : "/m/client");
  return (
    <>
      {children}
      <TabBar />
      <SurveyPrompt />
    </>
  );
}
