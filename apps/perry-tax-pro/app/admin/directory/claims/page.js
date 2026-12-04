import Link from "next/link";
import { redirect } from "next/navigation";
import { getFirebaseSession } from "@/lib/auth";
import { isGeneralAdmin } from "@/lib/staff";
import { listClaims } from "@/lib/directory-claims";
import Icon from "@/components/Icon";
import { Empty, PageHead } from "@/components/ui";
import { ClaimDecision } from "../DirectoryActions";

export const metadata = { title: "Directory claims" };
const when = (iso) => (iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) : "");
const LABEL = { PENDING: "waiting for review", CODE_SENT: "code sent", APPROVED: "approved", REJECTED: "rejected" };

export default async function ClaimsPage() {
  const session = await getFirebaseSession();
  if (!await isGeneralAdmin(session)) redirect("/admin/my-work");
  const claims = await listClaims().catch(() => null);
  const open = (claims || []).filter((c) => c.status === "PENDING");
  return (
    <>
      <PageHead kicker="Business directory" icon="shield" title="Claims" desc="Owners who claimed a listing. Code claims approve themselves when the code sent to the business phone is right; proof claims wait for you. Check the registration number on the Georgia Secretary of State business search before approving.">
        <Link href="/admin/directory" className="btn btn-ghost"><Icon name="store" size={16} /> Listings</Link>
      </PageHead>
      {claims === null && <div className="alert alert-error"><Icon name="alert" size={16} />Claims could not be loaded (server identity unavailable).</div>}
      <div className="row"><span className={`pill ${open.length ? "warn" : ""}`}>{open.length} waiting for review</span><span className="pill">{(claims || []).length} in all</span></div>
      <div className="card mt">
        {!claims?.length ? <Empty icon="shield" title="No claims yet">When an owner claims a listing, it appears here.</Empty> : (
          <div className="stack-sm">
            {claims.map((c) => (
              <div key={c.id} className="list-item" style={{ alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
                <div style={{ minWidth: 0, flex: "1 1 320px" }}>
                  <b><Link href={`/admin/directory/${c.listingSlug}`}>{c.listingName}</Link></b>
                  <div className="hint">{c.claimantName || "—"} · {c.claimantEmail} · {c.role}</div>
                  <div className="hint">{c.method === "SMS" ? `Code to ${c.sentTo || "business phone"}${c.attempts ? ` · ${c.attempts} tries` : ""}` : "Proof for review"} · {when(c.updatedAt)}</div>
                  {c.evidence && <div className="small">Registration / license: <b>{c.evidence}</b></div>}
                  {c.note && <div className="small" style={{ whiteSpace: "pre-line" }}>{c.note}</div>}
                  {c.decisionNote && <div className="hint">Decision: {c.decisionNote}</div>}
                </div>
                <div className="row nowrap" style={{ alignItems: "flex-start" }}>
                  <span className={`badge ${c.status === "APPROVED" ? "s-PUBLISHED" : c.status === "REJECTED" ? "s-DRAFT" : ""}`}>{LABEL[c.status] || c.status}</span>
                  {["PENDING", "CODE_SENT"].includes(c.status) && <ClaimDecision id={c.id} />}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}