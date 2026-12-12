"use client";
import { useEffect, useRef, useState } from "react";

export const DEVICES = {
  desktop: { label: "Desktop", width: 1280 },
  tablet: { label: "Tablet", width: 820 },
  mobile: { label: "Mobile", width: 390 },
};

// The real website at the real width of the device, scaled down to the space available. No
// iframe: our pages refuse to be framed (frame-ancestors 'none'), and the website's layout
// follows its container (website.css), not the window.
export default function PreviewFrame({ device, reset, children }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const [space, setSpace] = useState(0);
  const { width } = DEVICES[device];

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSpace(entry.contentRect.width));
    observer.observe(outer.current);
    return () => observer.disconnect();
  }, []);

  // Another template or size starts from the top.
  useEffect(() => { inner.current?.scrollTo(0, 0); }, [reset]);

  const scale = space ? Math.min(1, space / width) : 1;
  return (
    <div className="ws-frame" ref={outer}>
      <div ref={inner} className="ws-frame-in" tabIndex={0} role="region" aria-label={`Preview, ${DEVICES[device].label.toLowerCase()}`} style={{ width, height: `${100 / scale}%`, transform: `translateX(-50%) scale(${scale})`, visibility: space ? "visible" : "hidden" }}>
        {children}
      </div>
    </div>
  );
}
