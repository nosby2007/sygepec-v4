import "./mobile.css";
import AppMark from "@/components/mobile/AppMark";
import InnovAIBubble from "@/components/InnovAIBubble";

// The InnovaBook mobile app. The Android/iOS shell (mobile/ in this repo) opens /m on
// the live site; the same screens also work in a phone browser.
export const metadata = {
  title: { default: "InnovaBook", template: "%s | InnovaBook" },
  robots: { index: false },
  appleWebApp: { capable: true, title: "InnovaBook", statusBarStyle: "default" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1f3a",
};

export default function MobileLayout({ children }) {
  return <div className="m-app"><AppMark />{children}<InnovAIBubble /></div>;
}
