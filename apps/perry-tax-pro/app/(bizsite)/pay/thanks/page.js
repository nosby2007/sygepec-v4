import Link from "next/link";
import Icon from "@/components/Icon";
import { formatMoney } from "@/lib/regions";
import { APP_SCHEMES } from "@/lib/app-mode";
import { confirmInvoicePayment } from "@/lib/connect";
import VisitorFrame from "@/components/website/VisitorFrame";
import { resolveBusiness } from "@/lib/business-booking";

export const metadata = { title: { absolute: "Payment" }, description: null, openGraph: { images: [] }, twitter: { card: "summary", images: [] }, robots: { index: false } };

// Where a business's customer lands after paying an invoice or a booking deposit online.
// Stripe opens in the phone's browser, so people who started in the app get a way back.
export default async function Page({ searchParams }) {
  const params = await searchParams;
  const scheme = APP_SCHEMES[params?.app];
  const result = params?.cancelled ? null : await confirmInvoicePayment(params?.session_id, params?.acct).catch(() => null);
  // Back on the pages of the business that was paid, never on the tax office's.
  const profile = await resolveBusiness(result?.slug || params?.b).catch(() => null);
  const view = params?.cancelled
    ? params?.deposit
      ? { icon: "x", title: "Deposit not paid", text: "Nothing was charged. Without the deposit the time is released in about 30 minutes. You can book again whenever you are ready." }
      : { icon: "x", title: "Payment cancelled", text: "Nothing was charged. You can use the same link again to pay." }
    : result?.paid && result.deposit
      ? { icon: "check", title: "You are booked", text: `Your ${formatMoney(result.amountCents, result.currency)} deposit to ${result.business} is paid and your booking is saved. It counts toward the price. A receipt from Stripe is on its way to your email.` }
    : result?.paid
      ? { icon: "check", title: "Payment received", text: `Thank you. ${formatMoney(result.amountCents, result.currency)} was paid to ${result.business}. A receipt from Stripe is on its way to your email.` }
      : result
        ? { icon: "clock", title: "Payment processing", text: `Your payment to ${result.business} is still being confirmed. Refresh this page in a minute.` }
        : { icon: "alert", title: "We could not find this payment", text: "If you were charged, your receipt from Stripe is the proof of payment. Contact the business with it." };
  return (
    <VisitorFrame profile={profile}>
    <main className="signed-out">
      <div className="signed-out-card">
        <span className="signed-out-icon"><Icon name={view.icon} size={30} /></span>
        <h1>{view.title}</h1>
        <p>{view.text}</p>
        {scheme
          ? <a id="back-to-app" href={`${scheme}://open`} className="btn btn-primary btn-lg">Back to the app</a>
          : <Link href={profile ? `/business/${profile.slug}` : "/find"} className="btn btn-ghost btn-lg">{profile ? `Back to ${profile.name}` : "Close"}</Link>}
      </div>
    </main>
    </VisitorFrame>
  );
}
