"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { trackEvent } from "@/components/DirectoryTrack";
import { sectionTitle } from "@/lib/website-config";
import { themeVars } from "@/lib/website-theme";
import { sectionHasContent } from "@/lib/website-view";
import { BookingDialog, GalleryDialog, MenuDialog, PersonDialog, ServiceDialog } from "./dialogs";
import Luxury from "./templates/Luxury";
import Modern from "./templates/Modern";
import Corporate from "./templates/Corporate";
import Creative from "./templates/Creative";
import "./website.css";

const VIEWS = { luxury: Luxury, modern: Modern, corporate: Corporate, creative: Creative };
const DIALOGS = { service: ServiceDialog, booking: BookingDialog, gallery: GalleryDialog, person: PersonDialog, menu: MenuDialog };

// In the Studio preview only the links inside the page work: nothing dials, mails or leaves.
function stayInPreview(event) {
  const link = event.target.closest?.("a[href]");
  if (link && !link.getAttribute("href").startsWith("#")) event.preventDefault();
}

const Site = createContext(null);
export const useSite = () => useContext(Site);

// A business's whole website: the chosen template plus the dialogs every template shares.
// The same component draws the public page (rendered on the server first) and the live preview
// in the Studio, so what the owner sees is what visitors get.
//
// view: lib/website-view.js. config: lib/website-config.js.
// preview: nothing is counted, booked or added to the browser history.
export default function BusinessWebsite({ view, config, entryKey = null, preview = false }) {
  const [dialog, setDialog] = useState(null);
  const open = useRef(false);
  const afterClose = useRef(null);

  const finish = useCallback(() => {
    open.current = false;
    setDialog(null);
    const next = afterClose.current;
    afterClose.current = null;
    if (next) requestAnimationFrame(next);
  }, []);

  // An open dialog is one step in the browser history, so Back (and the Android back
  // gesture) closes it instead of leaving the site.
  const show = useCallback((type, props = {}) => {
    if (!open.current && !preview) window.history.pushState({ bwDialog: true }, "");
    open.current = true;
    setDialog({ type, props });
  }, [preview]);

  const close = useCallback((then) => {
    if (!open.current) return;
    open.current = false;
    afterClose.current = typeof then === "function" ? then : null;
    if (preview) finish();
    else window.history.back();
  }, [preview, finish]);

  useEffect(() => {
    if (preview) return undefined;
    window.addEventListener("popstate", finish);
    return () => window.removeEventListener("popstate", finish);
  }, [preview, finish]);

  const site = useMemo(() => {
    const sections = config.sections.filter((s) => s.enabled && sectionHasContent(s.id, view)).map((s) => ({ id: s.id, title: sectionTitle(s) }));
    return {
      view, config, preview, sections, close,
      track: (event) => { if (!preview && entryKey) trackEvent(entryKey, event); },
      openService: (id) => show("service", { id }),
      openBooking: (props) => {
        if (!preview && entryKey) trackEvent(entryKey, "book");
        show("booking", props);
      },
      openPhoto: (index) => show("gallery", { index }),
      openPerson: (id) => show("person", { id }),
      openMenu: () => show("menu"),
    };
  }, [view, config, preview, entryKey, show, close]);

  const Template = VIEWS[config.template] || Modern;
  const Open = dialog && DIALOGS[dialog.type];
  return (
    <Site.Provider value={site}>
      <div className={`bw bw-${config.template}`} data-nav={config.theme.nav} data-button={config.theme.button} style={themeVars(config)} onClickCapture={preview ? stayInPreview : undefined}>
        <a className="bw-skip" href="#bw-main">Skip to content</a>
        <Template />
        {/* The key restarts the dialog when one opens another (a service, then its booking). */}
        {Open && <Open key={dialog.type} {...dialog.props} />}
      </div>
    </Site.Provider>
  );
}
