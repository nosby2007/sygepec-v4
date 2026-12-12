"use client";
import Link from "next/link";

// Counts a click for the owner's directory stats (no visitor data).
export function trackEvent(entryKey, event) {
  try {
    fetch("/api/directory/event", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: entryKey, event }) }).catch(() => {});
  } catch {}
}

// A link that counts its click.
export function TrackedLink({ entryKey, event, href, internal = false, children, ...rest }) {
  const onClick = () => entryKey && trackEvent(entryKey, event);
  return internal
    ? <Link href={href} onClick={onClick} {...rest}>{children}</Link>
    : <a href={href} onClick={onClick} {...rest}>{children}</a>;
}