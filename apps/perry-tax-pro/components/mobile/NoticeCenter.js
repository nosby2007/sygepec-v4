"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { NOTICE_KINDS, ago, groupNotices } from "@/lib/inbox-shared";

// The notification center: every notice the account received in this app, newest first,
// with a filter by kind. Opening it marks everything read (unread dots stay for this visit).
export default function NoticeCenter({ app, notices, nowMs, timeZone, empty }) {
  const [filter, setFilter] = useState("all");
  useEffect(() => {
    if (notices.some((n) => !n.readAt)) fetch("/api/inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ app }) }).catch(() => {});
  }, [app, notices]);
  const kinds = useMemo(() => Object.keys(NOTICE_KINDS).filter((k) => notices.some((n) => n.kind === k)), [notices]);
  const shown = filter === "all" ? notices : notices.filter((n) => n.kind === filter);
  const groups = groupNotices(shown, nowMs, timeZone);
  return (
    <>
      {kinds.length > 1 && (
        <div className="m-filters" role="group" aria-label="Show">
          <button type="button" className="m-chip" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All</button>
          {kinds.map((k) => <button key={k} type="button" className="m-chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{NOTICE_KINDS[k].label}</button>)}
        </div>
      )}
      {groups.length === 0 ? (
        <div className="m-empty"><Icon name="bell" size={34} /><b>No notifications yet</b>{empty}</div>
      ) : groups.map((g) => (
        <section key={g.label}>
          <div className="m-section" style={{ margin: "18px 0 8px" }}><h2 style={{ fontSize: 16, color: "var(--muted)" }}>{g.label}</h2></div>
          <div className="m-list">
            {g.items.map((n) => {
              const body = (
                <>
                  <span className={`m-notice-icon k-${n.kind}`}><Icon name={NOTICE_KINDS[n.kind].icon} size={20} /></span>
                  <div className="m-row-text">
                    <b>{n.title}</b>
                    {n.body && <span className="m-notice-body">{n.body}</span>}
                    <small className="m-notice-time">{ago(n.createdAt, nowMs, timeZone)}</small>
                  </div>
                  {!n.readAt && <i className="m-dot" aria-label="Unread" />}
                </>
              );
              return n.link
                ? <Link key={n.id} href={n.link} className={`m-row m-notice${n.readAt ? "" : " unread"}`} prefetch={false}>{body}</Link>
                : <div key={n.id} className={`m-row m-notice${n.readAt ? "" : " unread"}`}>{body}</div>;
            })}
          </div>
        </section>
      ))}
    </>
  );
}
