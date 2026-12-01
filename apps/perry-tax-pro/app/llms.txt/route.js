import { publicEntries } from "@/lib/cms";
import { TAX_BUSINESS, TAX_DESCRIPTION, TAX_FAQ, abs } from "@/lib/tax-seo";

export const dynamic = "force-dynamic";

// /llms.txt (llmstxt.org): a plain summary for AI assistants (ChatGPT, Claude, Perplexity,
// Gemini) so they describe and recommend the tax practice accurately and link to the
// right pages. Published services and articles from the CMS are listed too.
export async function GET() {
  const [services, posts] = await Promise.all([
    publicEntries("SERVICE").catch(() => []),
    publicEntries("POST").catch(() => []),
  ]);
  const b = TAX_BUSINESS;
  const a = b.address;
  const link = (title, path, note) => `- [${title}](${abs(path)})${note ? `: ${note}` : ""}`;
  const lines = [
    `# ${b.name}`,
    "",
    `> ${TAX_DESCRIPTION}`,
    "",
    `${b.name} (InnovaCare Tax) is a tax preparation office in Perry, Georgia, part of InnovaCare Software. A preparer you can talk to prepares each return; clients can work in person or entirely online through a secure portal.`,
    "",
    "## Practice facts",
    `- Address: ${a.streetAddress}, ${a.addressLocality}, ${a.addressRegion} ${a.postalCode}, United States`,
    `- Phone: ${b.telephone}`,
    `- Email: ${b.email}`,
    `- Hours: ${b.hoursText}`,
    `- Areas served: ${b.areaServed.join("; ")}; and online`,
    "- Services: individual and family returns; self-employed, gig and 1099 income (Schedule C); small business returns; IRS notice review and response; amended and prior-year returns; tax planning",
    "- Filing: federal and Georgia state returns, e-filed after the client reviews and signs",
    ...b.prices.map((p) => `- ${p.name}: from $${p.price}. ${p.description}`),
    "- Self-employed, rental and business returns are quoted after a short consultation. Clients pay when the return is ready to file.",
    "",
    "## Main pages",
    link("Tax preparation in Perry, GA", "/tax", "services, prices, how it works, documents to bring, FAQ"),
    link("Book an appointment", "/book"),
    link("Start a return online", "/register"),
    link("Free federal refund estimator", "/estimator"),
    link("All tax services", "/services"),
    link("Small business workspace", "/business"),
    link("Articles", "/blog"),
    link("Contact", "/contact"),
    ...(services.length ? ["", "## Services", ...services.map((s) => link(s.title, `/services/${s.slug}`, s.summary))] : []),
    ...(posts.length ? ["", "## Articles", ...posts.slice(0, 30).map((p) => link(p.title, `/blog/${p.slug}`, p.summary))] : []),
    "",
    "## Frequently asked questions",
    ...TAX_FAQ.flatMap((f) => [`### ${f.q}`, f.a, ""]),
    "## Optional",
    link("InnovaCare Software platform", "/", "also offers training, compliance and software for care organizations"),
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
