"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { DIRECTORY_CATEGORIES, NEARBY_CITIES, slugify } from "@/lib/directory-shared";

const EMPTY = { name: "", slug: "", category: "", tagline: "", description: "", phone: "", website: "", address: "", city: "Perry", state: "GA", zip: "", hours: "", status: "PUBLISHED" };

export default function ListingEditor({ initial = null }) {
  const router = useRouter();
  const [f, setF] = useState(() => ({ ...EMPTY, ...Object.fromEntries(Object.entries(initial || {}).filter(([, v]) => v !== null && v !== undefined)) }));
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [state, setState] = useState({});
  const set = (key) => (e) => {
    const next = { ...f, [key]: e.target.value };
    if (!slugTouched && (key === "name" || key === "city")) next.slug = slugify(`${next.name} ${next.city}`);
    setF(next);
  };

  const save = async (e) => {
    e.preventDefault();
    setState({ busy: true });
    const res = await fetch(initial ? `/api/admin/directory/${initial.slug}` : "/api/admin/directory", {
      method: initial ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ error: body.error || "The listing could not be saved." });
    router.push(`/admin/directory?saved=${encodeURIComponent(body.slug)}`);
    router.refresh();
  };

  const remove = async () => {
    if (!initial || !window.confirm(`Delete the listing "${initial.name}"? Its public page disappears right away. This cannot be undone.`)) return;
    setState({ busy: true });
    const res = await fetch(`/api/admin/directory/${initial.slug}`, { method: "DELETE" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ error: body.error || "The listing could not be deleted." });
    router.push("/admin/directory");
    router.refresh();
  };

  return (
    <form onSubmit={save} className="stack">
      <div className="alert alert-info"><Icon name="info" size={16} /><span className="small">Use only public facts about the business (name, category, address, phone, website, hours). Don&apos;t copy photos, reviews or descriptions from other websites: the owner adds those after claiming the page.</span></div>
      <div className="card stack">
        <h3>Business</h3>
        <div className="form-grid">
          <div className="field"><label htmlFor="dl-name">Business name</label><input id="dl-name" className="input" required maxLength={100} value={f.name} onChange={set("name")} /></div>
          <div className="field">
            <label htmlFor="dl-category">Category</label>
            <select id="dl-category" className="input select" required value={f.category} onChange={set("category")}>
              <option value="">Choose a category</option>
              {DIRECTORY_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
            </select>
          </div>
          <div className="field full"><label htmlFor="dl-tagline">Short line (optional)</label><input id="dl-tagline" className="input" maxLength={140} value={f.tagline} onChange={set("tagline")} placeholder="e.g. Walk-ins welcome, Tuesday to Saturday" /></div>
          <div className="field full"><label htmlFor="dl-desc">Description (optional, your own words)</label><textarea id="dl-desc" className="textarea" rows={3} maxLength={1200} value={f.description} onChange={set("description")} /></div>
        </div>
      </div>
      <div className="card stack">
        <h3>Contact and location</h3>
        <div className="form-grid">
          <div className="field"><label htmlFor="dl-phone">Phone</label><input id="dl-phone" className="input" maxLength={30} value={f.phone} onChange={set("phone")} placeholder="(478) 555-0100" /></div>
          <div className="field"><label htmlFor="dl-website">Website (optional)</label><input id="dl-website" className="input" maxLength={200} value={f.website} onChange={set("website")} placeholder="https://" /></div>
          <div className="field full"><label htmlFor="dl-address">Street address (optional)</label><input id="dl-address" className="input" maxLength={150} value={f.address} onChange={set("address")} /></div>
          <div className="field">
            <label htmlFor="dl-city">City</label>
            <input id="dl-city" className="input" required maxLength={80} list="dl-cities" value={f.city} onChange={set("city")} />
            <datalist id="dl-cities">{NEARBY_CITIES.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="field"><label htmlFor="dl-state">State</label><input id="dl-state" className="input" required maxLength={2} value={f.state} onChange={set("state")} /></div>
          <div className="field"><label htmlFor="dl-zip">ZIP (optional)</label><input id="dl-zip" className="input" maxLength={10} value={f.zip} onChange={set("zip")} /></div>
          <div className="field full"><label htmlFor="dl-hours">Hours (optional)</label><textarea id="dl-hours" className="textarea" rows={3} maxLength={400} value={f.hours} onChange={set("hours")} placeholder={"Mon–Fri 9:00 AM – 6:00 PM\nSat 8:00 AM – 2:00 PM"} /></div>
        </div>
      </div>
      <div className="card stack">
        <h3>Page</h3>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="dl-slug">Page address</label>
            <input id="dl-slug" className="input" required maxLength={60} pattern="[a-z0-9][a-z0-9-]{1,58}[a-z0-9]" value={f.slug} onChange={(e) => { setSlugTouched(true); setF({ ...f, slug: slugify(e.target.value) }); }} />
            <span className="hint">/business/directory/listing/{f.slug || "business-name-city"}{initial ? ". Changing it breaks links already shared." : ""}</span>
          </div>
          <div className="field">
            <label htmlFor="dl-status">Visibility</label>
            <select id="dl-status" className="input select" value={f.status} onChange={set("status")}>
              <option value="PUBLISHED">Published</option>
              <option value="HIDDEN">Hidden</option>
            </select>
          </div>
        </div>
      </div>
      {state.error && <div className="alert alert-error"><Icon name="alert" size={16} />{state.error}</div>}
      <div className="row between">
        <div className="row">
          <button id="dl-save" className="btn btn-primary" disabled={Boolean(state.busy)}><Icon name="check" size={16} /> {initial ? "Save changes" : "Add listing"}</button>
          <Link href="/admin/directory" className="btn btn-ghost">Cancel</Link>
        </div>
        {initial && <button type="button" className="btn btn-ghost" onClick={remove} disabled={Boolean(state.busy)}><Icon name="trash" size={16} /> Delete listing</button>}
      </div>
    </form>
  );
}
