"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { DIRECTORY_CATEGORIES, slugify } from "@/lib/directory-shared";

const EMPTY = { title: "", slug: "", intro: "", categories: [], citySlug: "", startsOn: "", endsOn: "", status: "DRAFT" };

export default function CollectionEditor({ initial = null, cities = [] }) {
  const router = useRouter();
  const [f, setF] = useState(() => ({ ...EMPTY, ...Object.fromEntries(Object.entries(initial || {}).filter(([, v]) => v !== null && v !== undefined)) }));
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [state, setState] = useState({});
  const set = (key) => (e) => {
    const next = { ...f, [key]: e.target.value };
    if (key === "title" && !slugTouched) next.slug = slugify(e.target.value);
    setF(next);
  };
  const toggle = (slug) => setF({ ...f, categories: f.categories.includes(slug) ? f.categories.filter((c) => c !== slug) : [...f.categories, slug] });

  const save = async (e) => {
    e.preventDefault();
    setState({ busy: true });
    const res = await fetch(initial ? `/api/admin/directory/collections/${initial.slug}` : "/api/admin/directory/collections", { method: initial ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ error: body.error || "The collection could not be saved." });
    router.push("/admin/directory/collections");
    router.refresh();
  };
  const remove = async () => {
    if (!initial || !window.confirm(`Delete the collection "${initial.title}"? Its page disappears right away.`)) return;
    setState({ busy: true });
    const res = await fetch(`/api/admin/directory/collections/${initial.slug}`, { method: "DELETE" });
    if (!res.ok) return setState({ error: "The collection could not be deleted." });
    router.push("/admin/directory/collections");
    router.refresh();
  };

  return (
    <form onSubmit={save} className="stack">
      <div className="card stack">
        <div className="form-grid">
          <div className="field full"><label htmlFor="dc-title">Title</label><input id="dc-title" className="input" required maxLength={90} value={f.title} onChange={set("title")} placeholder="e.g. Back-to-school braids in Perry" /></div>
          <div className="field full"><label htmlFor="dc-intro">Intro (your own words)</label><textarea id="dc-intro" className="textarea" rows={3} maxLength={600} value={f.intro} onChange={set("intro")} /></div>
          <div className="field">
            <label htmlFor="dc-city">City</label>
            <select id="dc-city" className="input select" value={f.citySlug} onChange={set("citySlug")}>
              <option value="">All cities</option>
              {cities.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="dc-status">Visibility</label>
            <select id="dc-status" className="input select" value={f.status} onChange={set("status")}><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option></select>
          </div>
          <div className="field"><label htmlFor="dc-start">Shows from (optional)</label><input id="dc-start" type="date" className="input" value={f.startsOn} onChange={set("startsOn")} /></div>
          <div className="field"><label htmlFor="dc-end">Until (optional)</label><input id="dc-end" type="date" className="input" value={f.endsOn} onChange={set("endsOn")} /></div>
          <div className="field full">
            <label htmlFor="dc-slug">Page address</label>
            <input id="dc-slug" className="input" required maxLength={60} value={f.slug} onChange={(e) => { setSlugTouched(true); setF({ ...f, slug: slugify(e.target.value) }); }} />
            <span className="hint">/business/directory/collections/{f.slug || "title"}</span>
          </div>
        </div>
      </div>
      <div className="card stack-sm">
        <h3>Categories in this collection</h3>
        <div className="row" style={{ flexWrap: "wrap" }}>
          {DIRECTORY_CATEGORIES.map((c) => (
            <label key={c.slug} className={`tag ${f.categories.includes(c.slug) ? "active" : ""}`} style={{ cursor: "pointer" }}>
              <input type="checkbox" checked={f.categories.includes(c.slug)} onChange={() => toggle(c.slug)} style={{ marginRight: 6 }} />{c.label}
            </label>
          ))}
        </div>
      </div>
      {state.error && <div className="alert alert-error"><Icon name="alert" size={16} />{state.error}</div>}
      <div className="row between">
        <div className="row">
          <button className="btn btn-primary" disabled={Boolean(state.busy)}><Icon name="check" size={16} /> {initial ? "Save changes" : "Create collection"}</button>
          <Link href="/admin/directory/collections" className="btn btn-ghost">Cancel</Link>
        </div>
        {initial && <button type="button" className="btn btn-ghost" onClick={remove} disabled={Boolean(state.busy)}><Icon name="trash" size={16} /> Delete</button>}
      </div>
    </form>
  );
}