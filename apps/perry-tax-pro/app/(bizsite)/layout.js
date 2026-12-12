import AppBar from "@/components/AppBar";
import { websiteFonts } from "@/components/website/fonts";
import { appHome } from "@/lib/app-mode";
import { appMode } from "@/lib/auth";

// Business websites carry the business's own header and footer, not ours, so they have their
// own layout next to (site). The address (/business/<slug>) is the same as before. Inside the
// native apps the app bar stays, to come back to the app.
export default async function BusinessSiteLayout({ children }) {
  const app = await appMode();
  if (!app) return <div className={websiteFonts}>{children}</div>;
  return <div className={`app-mode ${websiteFonts}`}><AppBar title="InnovaCare" home={appHome(app)} />{children}</div>;
}
