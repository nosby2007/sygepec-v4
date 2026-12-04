import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getFirebaseSession } from "@/lib/auth";
import { isGeneralAdmin } from "@/lib/staff";
import { directoryEntries } from "@/lib/directory";
import { getCollection } from "@/lib/directory-promo";
import { cityLabel, directoryIndex } from "@/lib/directory-shared";
import Icon from "@/components/Icon";
import { PageHead } from "@/components/ui";
import CollectionEditor from "../CollectionEditor";

export const metadata = { title: "Edit collection" };

export default async function EditCollectionPage({ params }) {
  if (!await isGeneralAdmin(await getFirebaseSession())) redirect("/admin/my-work");
  const c = await getCollection((await params).slug);
  if (!c) notFound();
  const cities = directoryIndex(await directoryEntries()).cities.map((x) => ({ slug: x.slug, label: cityLabel(x.city, x.state) }));
  const { updateTime: _u, tenantId: _t, createdBy: _cb, createdAt: _ca, updatedBy: _ub, updatedAt: _ua, ...initial } = c;
  return (
    <>
      <PageHead kicker="Business directory" icon="layers" title={c.title}>
        <Link href={`/business/directory/collections/${c.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost"><Icon name="eye" size={16} /> Public page</Link>
      </PageHead>
      <CollectionEditor initial={initial} cities={cities} />
    </>
  );
}