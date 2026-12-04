import { redirect } from "next/navigation";
import { getFirebaseSession } from "@/lib/auth";
import { isGeneralAdmin } from "@/lib/staff";
import { PageHead } from "@/components/ui";
import ListingEditor from "../ListingEditor";

export const metadata = { title: "Add a directory listing" };

export default async function NewListingPage() {
  if (!await isGeneralAdmin(await getFirebaseSession())) redirect("/admin/my-work");
  return (
    <>
      <PageHead kicker="Business directory" icon="store" title="Add a listing" desc="The business gets a public page with a Claim this business button." />
      <ListingEditor />
    </>
  );
}
