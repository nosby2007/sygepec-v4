"use client";
import Link from "next/link";

// A link that also counts the click for the owner's directory stats (no visitor data).
function track(entryKey, event) {
  try {
    fetch("/api/directory/event", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: entryKey, event }) }).catch(() => {});
  } catch {}
}

export function TrackedLink({ entryKey, event, href, internal = false, children, ...rest }) {
  const onClick = () => entryKey && track(entryKey, event);
  return internal
    ? <Link href={href} onClick={onClick} {...rest}>{children}</Link>
    : <a href={href} onClick={onClick} {...rest}>{children}</a>;
}