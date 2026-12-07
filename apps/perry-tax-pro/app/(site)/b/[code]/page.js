import Link from "next/link";
import { redirect } from "next/navigation";
import Icon from "@/components/Icon";
import { resolveShortCode } from "@/lib/business-booking";

// Short booking link sent to guests (innovacaresoftware.com/b/<code>): it opens their
// booking page. The code is their key to the booking, so never index or cache it.
export const metadata = { title: "Your booking", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ShortBookingLink({ params }) {
  const { code } = await params;
  const found = await resolveShortCode(code);
  if (found?.slug) redirect(`/business/${found.slug}/booking/${code}`);
  return (
    <main className="section container" style={{ maxWidth: 720, paddingTop: 60 }}>
      <div className="alert alert-error"><Icon name="alert" size={16} />This booking link is not valid. Check that you copied the whole link, or contact the business.</div>
      <Link href="/business/directory" className="btn btn-ghost mt">Find a business</Link>
    </main>
  );
}
