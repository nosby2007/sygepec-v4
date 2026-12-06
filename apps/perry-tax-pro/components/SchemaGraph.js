import { ldGraph } from "@/lib/seo-schema";

// One schema.org graph for a page (see lib/seo-schema.js).
export default function SchemaGraph({ nodes }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldGraph(nodes) }} />;
}
