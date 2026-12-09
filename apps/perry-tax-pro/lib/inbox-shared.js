// The notification center's pure parts (no server-only imports), shared with the tests.
//
// A notice: { id, kind, title, body, link, createdAt, readAt }
//   kind: appointment | review | billing | system

export const NOTICE_KINDS = {
  appointment: { icon: "calendar", label: "Appointments" },
  review: { icon: "star", label: "Reviews" },
  billing: { icon: "card", label: "Billing" },
  system: { icon: "bell", label: "InnovaBook" },
};

export const kindOf = (kind) => (NOTICE_KINDS[kind] ? kind : "system");

// Only links inside the app may be opened from a notice.
export const safeLink = (link) => (typeof link === "string" && /^\/(m|portal|business|b)(\/|$)/.test(link) && !link.startsWith("//") ? link : "");

const DAY = 86_400_000;

// Newest first, grouped "Today", "Yesterday", "This week", "Earlier".
export function groupNotices(rows, nowMs = Date.now(), timeZone = "America/New_York") {
  const dayKey = (ms) => new Date(ms).toLocaleDateString("en-CA", { timeZone });
  const today = dayKey(nowMs);
  const yesterday = dayKey(nowMs - DAY);
  const groups = [];
  for (const row of [...rows].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))) {
    const ms = Date.parse(row.createdAt) || 0;
    const key = dayKey(ms);
    const label = key === today ? "Today" : key === yesterday ? "Yesterday" : nowMs - ms < 7 * DAY ? "This week" : "Earlier";
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(row);
    else groups.push({ label, items: [row] });
  }
  return groups;
}

// "5 min", "3 h", "Mon", "Dec 2".
export function ago(iso, nowMs = Date.now(), timeZone = "America/New_York") {
  const ms = Date.parse(iso);
  if (!ms) return "";
  const diff = Math.max(0, nowMs - ms);
  if (diff < 60_000) return "now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min`;
  if (diff < DAY) return `${Math.floor(diff / 3_600_000)} h`;
  if (diff < 7 * DAY) return new Date(ms).toLocaleDateString("en-US", { weekday: "short", timeZone });
  return new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone });
}
