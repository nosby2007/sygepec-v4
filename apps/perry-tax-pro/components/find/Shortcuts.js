import Link from "next/link";
import Icon from "@/components/Icon";
import { SERVICE_CATEGORIES } from "@/lib/platform";

// Popular searches. `show` = the ones that find a business today (exploreList shortcuts).
export default function Shortcuts({ show, current = "" }) {
  const list = SERVICE_CATEGORIES.filter((c) => show.includes(c.q));
  if (!list.length) return null;
  return (
    <nav className="plat-chips" aria-label="Popular services">
      {list.map((c) => (
        <Link key={c.q} href={`/find?q=${encodeURIComponent(c.q)}`} className={`plat-chip${current.toLowerCase() === c.q ? " on" : ""}`} aria-current={current.toLowerCase() === c.q ? "page" : undefined}>
          <Icon name={c.icon} size={16} /> {c.label}
        </Link>
      ))}
    </nav>
  );
}
