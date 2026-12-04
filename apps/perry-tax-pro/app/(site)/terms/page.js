import CmsPage, { cmsPageMetadata } from "@/components/CmsPage";
import { SmsTermsSection } from "@/components/SmsPolicy";

export const generateMetadata = () => cmsPageMetadata("terms");

export default function Page() {
  return <CmsPage slug="terms"><SmsTermsSection /></CmsPage>;
}
