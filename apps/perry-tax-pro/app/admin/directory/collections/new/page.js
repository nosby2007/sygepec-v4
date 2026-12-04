import { redirect } from "next/navigation";
import { getFirebaseSession } from "@/lib/auth";
import { isGeneralAdmin } from "@/lib/staff";
import { directoryEntries } from "@/lib/directory";
import { cityLabel, directoryIndex } from "@/lib/directory-shared";
import { PageHead } from "@/components/ui";
import CollectionEditor from "../CollectionEditor";

export const metadata = { title: "New collection" };

export default async function NewCollectionPage() {
  if (!await isGeneralAdmin(await getFirebaseSession())) redirect("/admin/my-work");
  const cities = directoryIndex(await directoryEntries()).cities.map((c) => ({ slug: c.slug, label: cityLabel(c.city, c.state) }));
  return (
    <>
      <PageHead kicker="Business directory" icon="layers" title="New collection" desc="Pick the categories; every published business in them appears, with the usual order." />
      <CollectionEditor cities={cities} />
    </>
  );
}