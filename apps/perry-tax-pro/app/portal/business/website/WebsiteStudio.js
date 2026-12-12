"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import BusinessWebsite from "@/components/website/BusinessWebsite";
import { BUTTONS, cleanHex, defaultConfig, FONTS, NAVS, sameConfig, SECTIONS, TEMPLATES, TEMPLATE_IDS, TITLE_MAX, withTemplate } from "@/lib/website-config";
import { adjustedForText, PALETTES, themeVars } from "@/lib/website-theme";
import { sectionHasContent } from "@/lib/website-view";
import PreviewFrame, { DEVICES } from "./PreviewFrame";
import "./studio.css";

// Where the owner fills each section. The Studio never edits that data itself.
const SOURCES = {
  services: ["/portal/business/workspace", "Services"],
  gallery: ["/portal/business/profile", "Photos"],
  about: ["/portal/business/profile", "Description"],
  team: ["/portal/business/team", "Team"],
  reviews: ["/portal/business/growth", "Reviews"],
  contact: ["/portal/business/profile", "Contact and hours"],
};

const when = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

async function call(method, body) {
  const res = await fetch("/api/business/website", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const data = await res?.json().catch(() => ({}));
  if (!res?.ok) throw new Error(data?.error || "No connection. Your last changes are not saved yet.");
  return data.website;
}

export default function WebsiteStudio({ initial, view, isPublic, url, path }) {
  const router = useRouter();
  const [website, setWebsite] = useState(initial);
  const [config, setConfig] = useState(initial.draft);
  const [device, setDevice] = useState("desktop");
  const [tab, setTab] = useState("design");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState(null);
  // What the server holds, and the save in progress: changes are sent one after the other,
  // each with the version the previous one returned.
  const server = useRef({ version: initial.version, draft: initial.draft });
  const latest = useRef(initial.draft);
  const running = useRef(null);

  const change = (next) => {
    latest.current = next;
    setConfig(next);
    setNote(null);
  };
  const setTheme = (key, value) => change({ ...config, theme: { ...config.theme, [key]: value } });

  const save = useCallback(() => {
    running.current ||= (async () => {
      try {
        while (!sameConfig(latest.current, server.current.draft)) {
          const sent = latest.current;
          const saved = await call("PUT", { config: sent, version: server.current.version });
          server.current = { version: saved.version, draft: sent };
          setWebsite(saved);
        }
      } finally {
        running.current = null;
      }
    })();
    return running.current;
  }, []);

  // Drafts save themselves shortly after the last change.
  useEffect(() => {
    const timer = setTimeout(() => save().catch((e) => setNote({ error: e.message })), 900);
    return () => clearTimeout(timer);
  }, [config, save]);

  const saved = sameConfig(config, website.draft);
  useEffect(() => {
    if (saved) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saved]);

  const act = async (action, historyId, done) => {
    setBusy(action);
    setNote(null);
    try {
      await save();
      const next = await call("POST", { action, historyId, version: server.current.version });
      server.current = { version: next.version, draft: next.draft };
      latest.current = next.draft;
      setWebsite(next);
      setConfig(next.draft);
      setNote({ ok: done });
    } catch (e) {
      setNote({ error: e.message });
    }
    setBusy("");
  };

  const copy = async () => {
    const ok = await navigator.clipboard.writeText(url).then(() => true, () => false);
    setNote(ok ? { ok: "Link copied." } : { error: `Copy did not work. Your link: ${url}` });
  };

  // On a phone the preview starts at phone size.
  const showTab = (id) => {
    if (id === "preview" && tab !== id && window.innerWidth < 600) setDevice("mobile");
    setTab(id);
  };
  // The full-page preview shows the saved draft, so the last change is saved first.
  const fullPage = () => save().then(() => router.push("/portal/business/website/preview"), (e) => setNote({ error: e.message }));

  const changed = !sameConfig(config, website.live);
  const canPublish = !website.everPublished || changed;
  const status = !isPublic ? ["warn", "Not public yet"] : changed ? ["info", "Live, with unpublished changes"] : ["up", "Live"];
  return (
    <>
      <section className="card ws-overview" aria-label="Your website">
        <div className="ws-overview-text">
          <div className="row" style={{ gap: 10 }}>
            <span className={`pill ${status[0]}`}>{status[1]}</span>
            <span className="small muted">{TEMPLATES[website.live.template].label} template{website.publishedAt ? <>, published <time dateTime={website.publishedAt} suppressHydrationWarning>{when(website.publishedAt)}</time> by {website.publishedByName}</> : ", our starting design"}</span>
          </div>
          <b className="ws-url">{url.replace(/^https?:\/\//, "")}</b>
        </div>
        <div className="row ws-overview-act">
          {isPublic && <a className="btn btn-ghost btn-sm" href={path} target="_blank" rel="noopener"><Icon name="link" size={15} /> Visit</a>}
          <button type="button" className="btn btn-ghost btn-sm" onClick={copy}><Icon name="copy" size={15} /> Copy link</button>
          {isPublic && <Link className="btn btn-ghost btn-sm" href="/m/business/share"><Icon name="qr" size={15} /> QR code</Link>}
        </div>
      </section>
      {!isPublic && <div className="alert alert-info ws-gap"><span className="small">Your page is still private. You can design and publish the look now; visitors see it once you <Link href="/portal/business/profile"><b>set your public page to Published</b></Link>.</span></div>}

      <div className="ws-bar">
        <div className="seg ws-tabs" role="group" aria-label="Show">
          {[["design", "Design"], ["preview", "Preview"]].map(([id, label]) => <button key={id} type="button" className={tab === id ? "on" : ""} aria-pressed={tab === id} onClick={() => showTab(id)}>{label}</button>)}
        </div>
        <span className="small muted ws-saved" role="status">{saved ? (changed ? "Draft saved" : "No unpublished changes") : "Saving draft…"}</span>
        {website.everPublished && changed && <button type="button" className="btn btn-ghost btn-sm" disabled={Boolean(busy)} onClick={() => act("restore", undefined, "Back to the published design.")}><Icon name="history" size={15} /> Discard changes</button>}
        <button type="button" className="btn btn-primary btn-sm" disabled={!canPublish || Boolean(busy)} onClick={() => act("publish", undefined, isPublic ? "Published. Visitors see the new design now." : "Design published. It shows once your page is public.")}>{busy === "publish" ? "Publishing…" : "Publish"}</button>
      </div>
      <div aria-live="polite">{note && <div className={`alert ws-gap ${note.error ? "alert-error" : "alert-success"}`}><span className="small">{note.error || note.ok}</span></div>}</div>

      <div className="ws-grid" data-tab={tab}>
        <div className="ws-panel stack">
          <fieldset className="card ws-set">
            <legend>Template</legend>
            <div className="ws-templates">
              {TEMPLATE_IDS.map((id) => <TemplateCard key={id} id={id} name={view.name} config={withTemplate(config, id)} on={config.template === id} onPick={() => config.template !== id && change(withTemplate(config, id))} />)}
            </div>
            <p className="hint">Changing the template keeps your colors, sections and titles. Font, buttons and menu follow the template.</p>
          </fieldset>

          <fieldset className="card ws-set">
            <legend>Look</legend>
            <div className="ws-two">
              <ColorField id="ws-primary" label="Main color" value={config.theme.primary} fallback={PALETTES[config.template].primary} template={config.template} onChange={(v) => setTheme("primary", v)} />
              <ColorField id="ws-accent" label="Accent color" value={config.theme.accent} fallback={PALETTES[config.template].accent} template={config.template} onChange={(v) => setTheme("accent", v)} />
              <Select id="ws-font" label="Font" value={config.theme.font} options={Object.entries(FONTS).map(([k, f]) => [k, `${f.label}: ${f.text.toLowerCase()}`])} onChange={(v) => setTheme("font", v)} />
              <Select id="ws-button" label="Buttons" value={config.theme.button} options={Object.entries(BUTTONS)} onChange={(v) => setTheme("button", v)} />
              <Select id="ws-nav" label="Menu on large screens" value={config.theme.nav} options={Object.entries(NAVS)} onChange={(v) => setTheme("nav", v)} />
            </div>
          </fieldset>

          <fieldset className="card ws-set">
            <legend>Sections</legend>
            <SectionList config={config} view={view} onChange={change} />
          </fieldset>

          <details className="card ws-set ws-history">
            <summary>Published versions ({website.history.length})</summary>
            {website.history.length === 0 && <p className="small muted">Each time you publish, the version is kept here with its date and author. The last 10 are kept.</p>}
            <ul>
              {website.history.map((h, i) => (
                <li key={h.id}>
                  <div><b>{TEMPLATES[h.template].label}</b>{i === 0 && <span className="pill up">Live</span>}<div className="small muted"><time dateTime={h.at} suppressHydrationWarning>{when(h.at)}</time>, {h.byName}</div></div>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={Boolean(busy)} onClick={() => act("restore", h.id, "This version is in your draft. Publish to make it live.")}>Use as draft</button>
                </li>
              ))}
            </ul>
          </details>
          <button type="button" className="btn btn-ghost btn-sm ws-reset" onClick={() => change(defaultConfig(config.template))}>Reset to the template&apos;s own look</button>
        </div>

        <div className="ws-preview">
          <div className="ws-preview-head">
            <div className="seg" role="group" aria-label="Preview size">
              {Object.entries(DEVICES).map(([id, d]) => <button key={id} type="button" className={device === id ? "on" : ""} aria-pressed={device === id} onClick={() => setDevice(id)}>{d.label}</button>)}
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={fullPage}><Icon name="eye" size={15} /> Full page</button>
          </div>
          <PreviewFrame device={device} reset={`${config.template}-${device}`}>
            <BusinessWebsite view={view} config={config} preview />
          </PreviewFrame>
        </div>
      </div>
    </>
  );
}

// A small drawing of the template with the owner's own name, font and colors.
function TemplateCard({ id, name, config, on, onPick }) {
  return (
    <label className={`ws-template${on ? " on" : ""}`}>
      <input type="radio" name="ws-template" value={id} checked={on} onChange={onPick} />
      <span className={`ws-mini ws-mini-${id}`} style={themeVars(config)} aria-hidden="true">
        <b>{name}</b>
        <i className="p" /><i className="a" /><i className="l" /><i className="l" />
      </span>
      <span className="ws-template-text"><b>{TEMPLATES[id].label}</b><span className="small muted">{TEMPLATES[id].text}</span></span>
    </label>
  );
}

function ColorField({ id, label, value, fallback, template, onChange }) {
  // What is being typed, until it is a full color.
  const [typed, setTyped] = useState(null);
  const shown = value || fallback;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="ws-color">
        <input type="color" value={shown} aria-label={`${label}, picker`} onChange={(e) => { setTyped(null); onChange(e.target.value); }} />
        <input id={id} className="input" value={typed ?? shown} maxLength={7} spellCheck={false} autoComplete="off" onBlur={() => setTyped(null)} onChange={(e) => { const hex = cleanHex(e.target.value); setTyped(e.target.value); if (hex && e.target.value.length === 7) onChange(hex); }} />
      </div>
      {value ? <button type="button" className="ws-linkbtn" onClick={() => { setTyped(null); onChange(null); }}>Use the template color</button> : <span className="hint">The template&apos;s color</span>}
      {adjustedForText(value, template) && <span className="hint">For text we use a slightly different shade, so it stays readable.</span>}
    </div>
  );
}

function Select({ id, label, value, options, onChange }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([k, text]) => <option key={k} value={k}>{text}</option>)}</select>
    </div>
  );
}

function SectionList({ config, view, onChange }) {
  const list = useRef(null);
  const set = (i, patch) => onChange({ ...config, sections: config.sections.map((s, n) => (n === i ? { ...s, ...patch } : s)) });
  const move = (i, by) => {
    const sections = [...config.sections];
    const [item] = sections.splice(i, 1);
    sections.splice(i + by, 0, item);
    onChange({ ...config, sections });
    // The button stays under the keyboard focus, on the moved section.
    requestAnimationFrame(() => {
      const row = list.current?.children[i + by];
      const same = row?.querySelector(by < 0 ? ".up-btn" : ".down-btn");
      (same?.disabled ? row.querySelector("button:not(:disabled)") : same)?.focus();
    });
  };
  return (
    <ol className="ws-sections" ref={list}>
      {config.sections.map((s, i) => {
        const { title, text } = SECTIONS[s.id];
        const [href, source] = SOURCES[s.id];
        const empty = !sectionHasContent(s.id, view) || (s.id === "services" && view.services.length === 0);
        return (
          <li key={s.id} className={s.enabled ? "" : "off"}>
            <div className="ws-section-head">
              <label className="ws-check"><input type="checkbox" checked={s.enabled} onChange={(e) => set(i, { enabled: e.target.checked })} /> <b>{title}</b></label>
              <button type="button" className="ws-icon up-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${title} up`}><Icon name="chevron" size={16} /></button>
              <button type="button" className="ws-icon down-btn" disabled={i === config.sections.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${title} down`}><Icon name="chevron" size={16} /></button>
            </div>
            <p className="hint">{text}. <Link href={href}>Edit: {source}</Link></p>
            {s.enabled && empty && <p className="small ws-empty">{s.id === "services" ? "You have no public service yet. Visitors see how to contact you instead." : "Hidden for now: there is nothing to show yet."}</p>}
            {s.enabled && <input className="input" value={s.title} maxLength={TITLE_MAX} placeholder={title} aria-label={`Title of the ${title} section`} onChange={(e) => set(i, { title: e.target.value })} />}
          </li>
        );
      })}
    </ol>
  );
}
