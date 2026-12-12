import Link from "next/link";
import Icon from "@/components/Icon";
import { photoUrl } from "@/lib/photo-url";
import { initials } from "@/components/mobile/format";

// Business cards of the website search. `items` come from exploreList (lib/explore.js).
export default function PlaceCards({ items }) {
  return (
    <ul className="find-cards">
      {items.map((b) => (
        <li key={b.businessId} className="card find-card">
          <div className={`find-cover${b.cover ? "" : " none"}`} style={b.cover ? { backgroundImage: `url("${photoUrl(b.cover, 640)}")` } : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span className="find-logo">{b.logo ? <img src={photoUrl(b.logo, 128)} alt="" /> : initials(b.name)}</span>
          </div>
          <div className="find-body">
            <h3><Link href={`/business/${b.slug}`}>{b.name}</Link></h3>
            <p className="find-meta">
              {b.rating && <span className="find-rating"><Icon name="star" size={14} /> <b>{b.rating.toFixed(1)}</b> ({b.reviews})</span>}
              {b.place && <span>{b.place}</span>}
              {b.distance && <span>{b.distance}</span>}
            </p>
            {(b.services.length > 0 || b.tagline) && <p className="find-services">{b.services.join(", ") || b.tagline}</p>}
            {b.publicBooking && <Link href={`/business/${b.slug}/book`} className="btn btn-primary btn-sm find-book" aria-label={`Book with ${b.name}`}>Book</Link>}
          </div>
        </li>
      ))}
    </ul>
  );
}
