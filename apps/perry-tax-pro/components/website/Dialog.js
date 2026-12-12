"use client";
import { useEffect, useRef } from "react";
import Icon from "@/components/Icon";

// The one dialog of a business website: services, booking, photos, team and menu. Built on
// the browser's own <dialog>: the page behind is inert, so focus cannot leave it, and Escape
// works. On top of that: the page stops scrolling, and focus returns to what opened it.
// On a phone it is a sheet from the bottom edge, or the full screen with `full`.
//
// guard: do not close on a tap outside (a form someone is filling in).
export default function Dialog({ label, onClose, kind = "", full = false, guard = false, onKeyDown, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    const opener = document.activeElement;
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    if (el.showModal) el.showModal();
    else el.setAttribute("open", "");
    return () => {
      document.documentElement.style.overflow = overflow;
      if (el.close) el.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`bw-dialog${kind ? ` bw-dialog-${kind}` : ""}${full ? " bw-dialog-full" : ""}`}
      aria-label={label}
      onKeyDown={onKeyDown}
      // Escape asks to close; the owner of the dialog decides, so the browser history stays right.
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      // The event arrives late: by then the dialog may be open again (React runs effects twice in development).
      onClose={(e) => e.target === e.currentTarget && !e.currentTarget.open && onClose()}
      onMouseDown={(e) => { if (!guard && e.target === e.currentTarget) onClose(); }}
    >
      <div className="bw-dialog-body">
        <div className="bw-dialog-head">
          <button type="button" className="bw-dialog-close" onClick={onClose} aria-label="Close"><Icon name="x" size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
