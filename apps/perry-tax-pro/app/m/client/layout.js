import { redirect } from "next/navigation";
import { nativeApp } from "@/lib/auth";
import TabBar from "@/components/mobile/TabBar";
import SurveyPrompt from "@/components/survey/SurveyPrompt";

// The InnovaBook client app: explore and book local businesses, follow your bookings and
// your tax return. Explore and business pages are open to everyone; the other tabs ask
// for sign-in. The business app never shows these tabs (only its own).
export default async function ClientAppLayout({ children }) {
  if ((await nativeApp()) === "business") redirect("/m");
  return (
    <>
      {children}
      <TabBar app="client" />
      <SurveyPrompt />
    </>
  );
}
