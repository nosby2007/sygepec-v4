import Link from "next/link";
import Icon from "@/components/Icon";
import SettingsList from "@/components/mobile/SettingsList";

export const metadata = { title: "Settings" };

// Each entry opens the full screen for that setting (most are shared with the website).
const ITEMS = [
  { icon: "card", title: "Getting paid by clients", text: "Connect your bank to take card payments", href: "/m/business/billing/bank" },
  { icon: "bell", title: "Notifications", text: "Bookings, cancellations, reviews and billing updates", href: "/m/business/notifications" },
  { icon: "qr", title: "Get booked: link & scan code", text: "Your booking link and a printable scan-to-book card", href: "/m/business/share" },
  { icon: "sparkle", title: "Website Studio", text: "Template, colors and sections of your website, with a live preview", href: "/portal/business/website" },
  { icon: "layers", title: "Services", text: "Add services, prices, durations and photos", href: "/portal/business/workspace" },
  { icon: "clock", title: "Schedule & hours", text: "Opening hours, closed days, notice and cancellation rules", href: "/portal/business/profile" },
  { icon: "users", title: "Staff", text: "Add team members, their services and working hours", href: "/portal/business/team" },
  { icon: "store", title: "Business details", text: "Name, address, contact details, description and public link", href: "/portal/business/profile" },
  { icon: "link", title: "Online booking", text: "Publish your page and choose whether bookings confirm automatically", href: "/portal/business/profile" },
  { icon: "receipt", title: "Invoices & bookkeeping", text: "Invoices, income, expenses, receipts and your books", href: "/portal/business/accounting" },
  { icon: "wallet", title: "Plan & payments", text: "Your plan, receipts, payments and card on file", href: "/m/business/billing" },
  { icon: "shield", title: "Security", text: "Two-step sign-in and your password", href: "/portal/security" },
  { icon: "star", title: "Give feedback", text: "A 1-minute survey about the app", href: "/m/feedback" },
  { icon: "help", title: "Help center", text: "How-tos, tips and contact", href: "/m/business/help" },
  { icon: "file", title: "Terms & privacy", text: "Terms of service and privacy policy", href: "/terms" },
  { icon: "help", title: "Support", text: "Ask for help and see our replies", href: "/portal/support" },
  { icon: "x", title: "Delete account", text: "Remove your account and sign-in", href: "/m/account/delete" },
];

export default function Page() {
  return (
    <main className="m-main">
      <div className="m-head"><Link className="m-back" href="/m/business/profile"><Icon name="back" size={24} /> Settings</Link></div>
      <SettingsList items={ITEMS} />
    </main>
  );
}
