import { PageHead } from "@/components/ui";
import FeedbackPanel from "@/components/survey/FeedbackPanel";
import { getFirebaseSession, requireRole } from "@/lib/auth";
import { surveyApp } from "@/lib/surveys";

export const metadata = { title: "Give feedback" };

export default async function Page() {
  await requireRole("CLIENT");
  const app = await surveyApp(await getFirebaseSession());
  return (
    <>
      <PageHead kicker="Help us improve" icon="star" title="Give feedback" desc="A 1-minute survey. Our team reads every answer and uses it to decide what to build next." />
      <div className="card" style={{ maxWidth: 640 }}>
        <FeedbackPanel app={app} variant="portal" />
      </div>
    </>
  );
}
