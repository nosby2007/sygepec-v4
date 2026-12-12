"use client";
import Link from "next/link";
import { useState } from "react";
import Icon from "@/components/Icon";
import { photoSet, photoUrl } from "@/lib/photo-url";
import { useSite } from "./BusinessWebsite";

// Business components shared by the four templates. Each template arranges and styles them
// its own way (website.css); what they show and do is the same everywhere.

// sizes: how wide the photo is shown, so the browser fetches a copy of that size
// (lib/photo-url.js) and not the full one.
export function Photo({ src, alt = "", eager = false, className, style, sizes = "100vw" }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img sizes={sizes} srcSet={photoSet(src)} src={photoUrl(src, 828)} alt={alt} className={className} style={style} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" />;
}

const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
export const Initials = ({ name, className = "" }) => <span className={`bw-initials ${className}`} aria-hidden="true">{initials(name)}</span>;

export function Logo({ className = "" }) {
  const { view } = useSite();
  return view.logo
    ? <Photo src={view.logo} sizes="42px" eager className={`bw-logo ${className}`} />
    : <Initials name={view.name} className={`bw-logo ${className}`} />;
}

export const duration = (minutes) => {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  return minutes % 60 ? `${h} h ${minutes % 60} min` : `${h} h`;
};

const plainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

// Opens the booking dialog. It is a real link to the booking page, so it also works without
// JavaScript, in a new tab, and when copied.
export function Book({ serviceId, staffId, kind = "primary", children = "Book now", label }) {
  const { view, openBooking } = useSite();
  if (!view.bookable) return null;
  return (
    <a
      className={`bw-btn bw-btn-${kind}`}
      href={serviceId ? `${view.bookHref}?service=${encodeURIComponent(serviceId)}` : view.bookHref}
      aria-label={label}
      onClick={(e) => { if (plainClick(e)) { e.preventDefault(); openBooking({ serviceId, staffId }); } }}
    >{children}</a>
  );
}

// The main action: book online, or call when the business takes no online booking.
export function MainAction({ kind = "primary", children = "Book now" }) {
  const { view, track } = useSite();
  if (view.bookable) return <Book kind={kind}>{children}</Book>;
  if (view.phone) return <a className={`bw-btn bw-btn-${kind}`} href={view.phoneHref} onClick={() => track("call")}><Icon name="phone" size={16} /> Call us</a>;
  return null;
}

// Scrolls to a section without adding a #fragment to the address or the history.
const goTo = (id) => document.getElementById(id)?.scrollIntoView({ block: "start" });
export function SectionLink({ id, className, children, onGo = goTo }) {
  return <a className={className} href={`#${id}`} onClick={(e) => { if (plainClick(e)) { e.preventDefault(); onGo(id); } }}>{children}</a>;
}

export function NavLinks({ onGo }) {
  const { sections } = useSite();
  return sections.map((s) => <SectionLink key={s.id} id={s.id} onGo={onGo}>{s.title}</SectionLink>);
}

export function Header({ brand = true }) {
  const { view, openMenu, sections } = useSite();
  return (
    <header className="bw-header">
      <div className="bw-wrap bw-header-in">
        <SectionLink id="bw-top" className="bw-brand">{brand && <Logo />}<span>{view.name}</span></SectionLink>
        <nav className="bw-nav" aria-label="Sections"><NavLinks /></nav>
        <div className="bw-header-act">
          <MainAction>{"Book"}</MainAction>
          {sections.length > 0 && <button type="button" className="bw-menu" onClick={openMenu} aria-label="Menu" aria-haspopup="dialog"><Icon name="menu" size={22} /></button>}
        </div>
      </div>
    </header>
  );
}

export function HeroActions({ book = "Book now", services = "See services" }) {
  const { sections } = useSite();
  return (
    <div className="bw-actions">
      <MainAction>{book}</MainAction>
      {sections.some((s) => s.id === "services") && <SectionLink id="services" className="bw-btn bw-btn-ghost">{services}</SectionLink>}
    </div>
  );
}

export function Section({ section, children, className = "", lead }) {
  return (
    <section id={section.id} className={`bw-section bw-s-${section.id} ${className}`} aria-labelledby={`${section.id}-title`}>
      <div className="bw-wrap">
        <div className="bw-section-head">
          <h2 id={`${section.id}-title`}>{section.title}</h2>
          {lead && <p>{lead}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

// A long list shows its first items; the rest is in the page (search engines read it) and
// opens with a button.
export function useMore(items, first) {
  const [all, setAll] = useState(false);
  const more = items.length > first && !all;
  return {
    hidden: (i) => more && i >= first,
    button: (noun) => more && <div className="bw-more"><button type="button" className="bw-btn bw-btn-ghost" onClick={() => setAll(true)}>Show all {items.length} {noun}</button></div>,
  };
}

export function NoServices() {
  const { view } = useSite();
  return <p className="bw-empty">Our services are coming soon.{view.phone || view.email ? " Contact us to book." : ""}</p>;
}

export const Details = ({ service, children = "View details" }) => {
  const { openService } = useSite();
  return <button type="button" className="bw-link" onClick={() => openService(service.id)} aria-label={`${children}: ${service.name}`}>{children}</button>;
};

export const Stars = ({ rating }) => <span className="bw-stars" role="img" aria-label={`${rating} out of 5`}>{"★".repeat(rating)}<span>{"★".repeat(5 - rating)}</span></span>;

export function Review({ review, children }) {
  return (
    <figure className="bw-review">
      <Stars rating={review.rating} />
      {review.comment && <blockquote>{review.comment}</blockquote>}
      <figcaption><b>{review.name || "Client"}</b>{review.service && <span>{review.service}</span>}</figcaption>
      {children}
    </figure>
  );
}
export const ReviewNote = () => <p className="bw-note">Reviews from real visits, chosen by the business and shown with each client&apos;s permission.</p>;

// Two photos on a row on a phone, three or four on a computer, at most 1160 px together.
const IN_GALLERY = "(max-width: 700px) 50vw, 390px";

export function PhotoButton({ photo, index, children, sizes = IN_GALLERY }) {
  const { view, openPhoto } = useSite();
  return (
    <button type="button" className="bw-photo" onClick={() => openPhoto(index)} aria-label={`Open photo ${index + 1} of ${view.photos.length}${photo.caption ? `: ${photo.caption}` : ""}`}>
      <Photo src={photo.url} sizes={sizes} alt={photo.caption || `Work by ${view.name}`} />
      {children}
    </button>
  );
}

// A team member: a button to the details when there is more to read, plain text otherwise.
export function PersonCard({ person, avatar = true }) {
  const { openPerson } = useSite();
  const inner = <>{avatar && <Initials name={person.name} />}<span className="bw-person-text"><b>{person.name}</b>{person.title && <span>{person.title}</span>}</span></>;
  return <button type="button" className="bw-person" onClick={() => openPerson(person.id)} aria-label={`About ${person.name}`}>{inner}</button>;
}

export function Hours({ title = "Opening hours" }) {
  const { hours } = useSite().view;
  if (!hours) return null;
  return (
    <div className="bw-hours">
      <h3>{title}</h3>
      <dl>
        {hours.days.map((d) => <div key={d.day} className={d.today ? "today" : undefined}><dt>{d.label}{d.today && <span> · Today</span>}</dt><dd>{d.text}</dd></div>)}
      </dl>
      {hours.zone && <p className="bw-note">Times are {hours.zone}.</p>}
    </div>
  );
}

export function TodayHours() {
  const today = useSite().view.hours?.days.find((d) => d.today);
  if (!today) return null;
  return <span className="bw-fact"><Icon name="clock" size={16} /> {today.open ? `Today ${today.text}` : "Closed today"}</span>;
}

export function Phone({ className = "bw-fact" }) {
  const { view, track } = useSite();
  return view.phone ? <a className={className} href={view.phoneHref} onClick={() => track("call")}><Icon name="phone" size={16} /> {view.phone}</a> : null;
}

export function Address({ className = "bw-fact" }) {
  const { view, track } = useSite();
  return view.address ? <a className={className} href={view.mapsUrl} target="_blank" rel="noopener noreferrer" onClick={() => track("directions")}><Icon name="building" size={16} /> {view.address}</a> : null;
}

export function ContactDetails({ title = "Get in touch" }) {
  const { view, track } = useSite();
  if (!view.phone && !view.email && !view.address && !view.website) return null;
  return (
    <div className="bw-contact">
      <h3>{title}</h3>
      <Phone className="bw-contact-row" />
      {view.email && <a className="bw-contact-row" href={`mailto:${view.email}`}><Icon name="mail" size={16} /> {view.email}</a>}
      <Address className="bw-contact-row" />
      {view.website && <a className="bw-contact-row" href={view.website.url} target="_blank" rel="noopener noreferrer nofollow" onClick={() => track("website")}><Icon name="link" size={16} /> {view.website.host}</a>}
      {view.mapsUrl && <a className="bw-btn bw-btn-ghost" href={view.mapsUrl} target="_blank" rel="noopener noreferrer" onClick={() => track("directions")}>Get directions</a>}
    </div>
  );
}

export function Footer() {
  const { view } = useSite();
  return (
    <footer className="bw-footer">
      <div className="bw-wrap">
        <span>{view.name}{view.place && <> · {view.place}</>}</span>
        <Link href="/business" prefetch={false}>Powered by InnovaBook</Link>
      </div>
    </footer>
  );
}

// Phones keep the main action under the thumb.
export function MobileBar() {
  const { view } = useSite();
  if (!view.bookable) return null;
  return <div className="bw-mobilebar">{view.phone && <Phone className="bw-btn bw-btn-ghost" />}<Book /></div>;
}
