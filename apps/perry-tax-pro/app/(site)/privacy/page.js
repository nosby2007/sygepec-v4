import CmsPage, { cmsPageMetadata } from "@/components/CmsPage";
import { SmsPrivacySection } from "@/components/SmsPolicy";

export const generateMetadata = () => cmsPageMetadata("privacy");

export default function Page() {
  return <CmsPage slug="privacy"><SmsPrivacySection /></CmsPage>;
}
