import AppShell from "@/components/AppShell";
import SurveyPrompt from "@/components/survey/SurveyPrompt";
import InnovAIBubble from "@/components/InnovAIBubble";
import { CurrencyProvider } from "@/components/CurrencyProvider";
import { appMode, getFirebaseSession, requireRole } from "@/lib/auth";
import { getOwnProfile } from "@/lib/business-booking";
import { currencyOf } from "@/lib/regions";

export const metadata = { title: "Client Portal", robots: { index: false } };

const taxLinks = [
  { href: "/portal", label: "Dashboard", icon: "home" },
  { href: "/portal/returns", label: "Tax Years", icon: "layers" },
  { href: "/portal/intake", label: "Tax Questionnaire", icon: "clipboard" },
  { href: "/portal/documents", label: "Documents", icon: "folder" },
  { href: "/portal/appointments", label: "Appointments", icon: "calendar" },
  { href: "/portal/messages", label: "Messages", icon: "chat" },
  { href: "/portal/support", label: "Support", icon: "help" },
  { href: "/portal/feedback", label: "Give feedback", icon: "star" },
  { href: "/portal/security", label: "Security", icon: "shield" },
];

const businessLinks = [
  { href: "/portal/business", label: "Business Overview", icon: "chart" },
  { href: "/portal/business/growth", label: "Growth hub", icon: "trending" },
  { href: "/portal/business/bookings", label: "Bookings", icon: "calendar" },
  { href: "/portal/business/customers", label: "Customers", icon: "users" },
  { href: "/portal/business/workspace", label: "Services & Billing", icon: "receipt" },
  { href: "/portal/business/team", label: "Team", icon: "user" },
  { href: "/portal/business/profile", label: "Public page", icon: "megaphone" },
  { href: "/portal/business/directory", label: "Directory & stats", icon: "store" },
  { href: "/portal/business/accounting", label: "Accounting", icon: "book" },
  { href: "/portal/business/plan", label: "Plan & payments", icon: "wallet" },
  { href: "/portal/support", label: "Support", icon: "help" },
  { href: "/portal/feedback", label: "Give feedback", icon: "star" },
  { href: "/portal/security", label: "Security", icon: "shield" },
];

export default async function PortalLayout({ children }) {
  const [s, app] = await Promise.all([requireRole("CLIENT"), appMode()]);
  // A business's own screens show its currency (AED for a UAE business).
  const business = s.accountType === "BUSINESS";
  const currency = business ? currencyOf(await getOwnProfile(await getFirebaseSession()).catch(() => null)) : "USD";
  return <AppShell links={business ? businessLinks : taxLinks} user={s} app={app}><CurrencyProvider currency={currency}>{children}</CurrencyProvider><SurveyPrompt /><InnovAIBubble /></AppShell>;
}
