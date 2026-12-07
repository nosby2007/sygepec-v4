import Link from "next/link";
import { redirect } from "next/navigation";
import Icon from "@/components/Icon";
import FeedbackPanel from "@/components/survey/FeedbackPanel";
import { getFirebaseSession } from "@/lib/auth";
import { surveyApp } from "@/lib/surveys";

export const metadata = { title: "Give feedback" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await getFirebaseSession();
  if (!session) redirect("/m/login?next=/m/feedback");
  const app = await surveyApp(session);
  return (
    <main className="m-main">
      <div className="m-head">
        <Link className="m-back" href={app === "business" ? "/m/business/settings" : "/m/client/profile"}><Icon name="back" size={24} /> Give feedback</Link>
      </div>
      <p className="m-sub">Tell us what works and what doesn&rsquo;t. Our team reads every answer.</p>
      <FeedbackPanel app={app} variant="mobile" />
    </main>
  );
}
