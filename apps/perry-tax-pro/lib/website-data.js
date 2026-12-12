import "server-only";
import { publicServices, publicStaff } from "@/lib/business-booking";
import { publicFeedback } from "@/lib/business-growth";
import { listPortfolio } from "@/lib/portfolio";
import { websiteView } from "@/lib/website-view";

// Reads everything a business website shows, with the same public reads as the booking page
// and the apps (no sign-in: only what the rules make public). Used by the public page and by
// the owner's preview, so both show the same thing.
export async function loadWebsiteView(profile) {
  const id = profile.businessId;
  const [services, staff, reviews, photos] = await Promise.all([publicServices(id), publicStaff(id), publicFeedback(id), listPortfolio(id)]);
  return websiteView({ profile, services, staff, reviews, photos });
}
